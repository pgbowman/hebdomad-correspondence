// Links. A link payload is built in four steps:
//
//   1. pack      the records become one CBOR list of positional tuples. A
//                reference to a record earlier in the same link is written as
//                its position (one byte) instead of its 12-byte ID. IDs
//                themselves are never stored: the reader recomputes them.
//   2. compress  raw DEFLATE with the built-in word list (dictionary.ts)
//   3. check     4 bytes of SHA-256 over the compressed bytes go in front,
//                so a cut or altered link is recognised at once
//   4. encode    base64url, after a tag: "H1." invitation, "R1." response
//
// The tag's digit is the codec version. A reader that meets a higher digit
// says so instead of guessing.
import { decode, encode } from 'cborg'
import { deflateSync, Inflate } from 'fflate'
import { sha256 } from '@noble/hashes/sha2.js'
import { DICTIONARY_V1 } from './dictionary.ts'
import { HebError } from './errors.ts'
import { LIMITS } from './limits.ts'
import {
  bytesToId, fromB64url, fromTuple, idToBytes, toB64url, toTuple,
  ID_BYTES, type Id, type Rec, type RecordSet,
} from './records.ts'

export const CODEC_VERSION = 1
const CHECK_BYTES = 4
const TAG = /^([A-Z])([0-9]+)\.(.*)$/s

export type LinkKind = 'H' | 'R'

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** The one order records are written in, so the same set always gives the same link. */
export function linkOrder(set: RecordSet): Rec[] {
  const recs = [...set.values()]
  const periods = recs.filter((r) => r.kind === 'period').sort((a, b) => a.generation - b.generation || cmp(a.id, b.id))
  const contributions = recs.filter((r) => r.kind === 'contribution').sort((a, b) => a.ts - b.ts || cmp(a.id, b.id))
  return [...periods, ...contributions]
}

export function packBytes(set: RecordSet): Uint8Array {
  const position = new Map<Id, number>()
  const tuples = linkOrder(set).map((rec, i) => {
    const tuple = toTuple(rec, (id) => position.get(id) ?? idToBytes(id))
    position.set(rec.id, i)
    return tuple
  })
  return encode(tuples)
}

export function unpackBytes(bytes: Uint8Array): Map<Id, Rec> {
  let raw: unknown
  try {
    raw = decode(bytes, {
      useMaps: true, strict: true, rejectDuplicateMapKeys: true,
      allowIndefinite: false, allowUndefined: false, allowBigInt: false,
    })
  } catch {
    throw new HebError('invalid', 'not a document')
  }
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > LIMITS.records) throw new HebError('invalid', 'record count')
  const seen: Rec[] = []
  const out = new Map<Id, Rec>()
  for (const tuple of raw) {
    const rec = fromTuple(tuple, (value, want) => {
      if (typeof value === 'number') {
        const earlier = Number.isInteger(value) ? seen[value] : undefined
        if (!earlier || earlier.kind !== want) throw new HebError('invalid', 'bad reference')
        return earlier.id
      }
      if (value instanceof Uint8Array && value.length === ID_BYTES) return bytesToId(value)
      throw new HebError('invalid', 'bad reference')
    })
    seen.push(rec)
    out.set(rec.id, rec)
  }
  return out
}

function inflateCapped(data: Uint8Array): Uint8Array {
  const chunks: Uint8Array[] = []
  let total = 0
  const inflater = new Inflate({ dictionary: DICTIONARY_V1 }, (chunk) => {
    total += chunk.length
    if (total > LIMITS.inflatedBytes) throw new HebError('too-large', 'inflated size')
    chunks.push(chunk)
  })
  try {
    // Small slices, so the cap is checked long before a hostile payload can expand.
    for (let i = 0; i < data.length; i += LIMITS.inflateSliceBytes) {
      const end = i + LIMITS.inflateSliceBytes
      inflater.push(data.subarray(i, end), end >= data.length)
    }
  } catch (e) {
    if (e instanceof HebError) throw e
    throw new HebError('damaged', 'inflate failed')
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  return out
}

/** Records to link payload, for example "R1.AbC…". Put it after "#" in a URL. */
export function encodeLink(set: RecordSet, kind?: LinkKind): string {
  if (set.size === 0) throw new HebError('empty')
  if (set.size > LIMITS.records) throw new HebError('too-large', 'record count')
  const packed = packBytes(set)
  if (packed.length > LIMITS.inflatedBytes) throw new HebError('too-large', 'document size')
  const squeezed = deflateSync(packed, { level: 9, mem: 12, dictionary: DICTIONARY_V1 })
  const body = new Uint8Array(CHECK_BYTES + squeezed.length)
  body.set(sha256(squeezed).subarray(0, CHECK_BYTES))
  body.set(squeezed, CHECK_BYTES)
  const tag = kind ?? ([...set.values()].some((r) => r.kind === 'contribution') ? 'R' : 'H')
  const payload = `${tag}${CODEC_VERSION}.${toB64url(body)}`
  if (payload.length - 3 > LIMITS.linkPayloadChars) throw new HebError('too-large', 'link length')
  return payload
}

export interface Decoded {
  kind: LinkKind
  records: Map<Id, Rec>
}

/** Accepts a bare payload, a "#payload" fragment or a whole URL containing one. */
// Links get roughed up on the way: a mail program wraps them, a sentence
// ends with a full stop, a site adds "?utm_source=…" behind them. The check
// bytes say when a reading is whole, so the reader may try a few tidy
// readings of what follows the tag and take the first one that checks out.
const B64_RUN = /^[A-Za-z0-9_-]*/
const MAX_PIECES = 400

function checked(payload: string): Uint8Array | null {
  if (payload.length < 8) return null
  let body: Uint8Array
  try { body = fromB64url(payload) } catch { return null }
  if (body.length <= CHECK_BYTES) return null
  const squeezed = body.subarray(CHECK_BYTES)
  const check = sha256(squeezed)
  for (let i = 0; i < CHECK_BYTES; i++) if (check[i] !== body[i]) return null
  return squeezed
}

/** The compressed bytes of the first whole reading of `rest`, the text after the tag. */
function wholeReading(rest: string): { payload: string; squeezed: Uint8Array } | null {
  // "=" at a line end is a mail soft break; ">" starts a quoted line.
  const pieces = rest.replace(/=\r?\n/g, '\n').split(/[\s>]+/)
  let joined = ''
  for (let i = 0; i < pieces.length && i < MAX_PIECES; i++) {
    const piece = pieces[i] as string
    const run = (B64_RUN.exec(piece) as RegExpExecArray)[0]
    joined += run
    if (joined.length > LIMITS.linkPayloadChars) break
    const squeezed = checked(joined)
    if (squeezed) return { payload: joined, squeezed }
    if (run.length < piece.length) break // something that is not link text: the link ended here
  }
  return null
}

function readLink(input: string): { kind: LinkKind; payload: string; squeezed: Uint8Array } {
  let text = input.trim()
  if (text.includes('%')) { try { text = decodeURIComponent(text) } catch { /* leave it as it came */ } }
  const hash = text.indexOf('#')
  if (hash >= 0) text = text.slice(hash + 1)
  text = text.replace(/^[\s<("']+/, '')
  if (text === '') throw new HebError('empty')
  const m = TAG.exec(text)
  if (!m) throw new HebError('damaged', 'no tag')
  const [, kind, version, rest] = m as unknown as [string, string, string, string]
  if (kind !== 'H' && kind !== 'R') throw new HebError(Number(version) > CODEC_VERSION ? 'version' : 'damaged', 'unknown kind')
  if (Number(version) !== CODEC_VERSION) throw new HebError(Number(version) > CODEC_VERSION ? 'version' : 'damaged', 'codec version')
  if ((B64_RUN.exec(rest) as RegExpExecArray)[0].length > LIMITS.linkPayloadChars) throw new HebError('too-large', 'link length')
  const whole = wholeReading(rest)
  if (!whole) throw new HebError('damaged', 'check failed')
  return { kind, ...whole }
}

/** The link as it was made, with whatever was wrapped around or into it removed. Throws if it cannot be read. */
export function tidyLink(input: string): string {
  const { kind, payload } = readLink(input)
  return `${kind}${CODEC_VERSION}.${payload}`
}

export function decodeLink(input: string): Decoded {
  const { kind, squeezed } = readLink(input)
  return { kind, records: unpackBytes(inflateCapped(squeezed)) }
}
