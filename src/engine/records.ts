// Records, their canonical byte form and their IDs.
//
// A record's ID is the first 12 bytes of SHA-256 over its canonical CBOR
// encoding, written as 16 link-safe characters. Because the ID is computed
// from the content, two different records can never share one, and a record
// can only refer to records that already existed: cycles are impossible.
import { encode } from 'cborg'
import { sha256 } from '@noble/hashes/sha2.js'
import { HebError } from './errors.ts'
import { FORMS, LIMITS, WORD_LIMITS, type Form } from './limits.ts'
import { countWords } from './words.ts'
import { dateToDays, daysToDate, isValidZone } from './clock.ts'

export type Id = string

export type Target =
  | { type: 'paragraph'; period: Id; index: number }
  | { type: 'contribution'; id: Id }
  | { type: 'question'; period: Id }

export interface Period {
  kind: 'period'
  id: Id
  /** ID of the first period of the conversation, or null if this is it. */
  root: Id | null
  parents: Id[]
  generation: number
  convenor: string
  /** Calendar date of Day 1, YYYY-MM-DD, in `zone`. */
  start: string
  zone: string
  question: string
  paragraphs: string[]
  title?: string
  returnUrl?: string
  /** Contributions from earlier periods that this one carries forward as its opening collection. */
  opening?: Id[]
  /** Fields this version does not understand, kept so the ID stays the same. */
  extra?: Map<number, unknown>
}

export interface Contribution {
  kind: 'contribution'
  id: Id
  /** The period this was written in. */
  period: Id
  day: number
  /** Seconds since the epoch, from the writer's own clock. Not a trusted time. */
  ts: number
  /** Three random bytes as hex, so identical texts from two people stay distinct. */
  nonce: string
  author: string
  form: Form
  text: string
  targets: Target[]
  sources?: string[]
  corrects?: Id
  /** Free labels chosen by the writer. A group's tags are simply the ones its records use. */
  tags?: string[]
  extra?: Map<number, unknown>
}

export type Rec = Period | Contribution
export type RecordSet = ReadonlyMap<Id, Rec>

// ---- bytes and IDs -------------------------------------------------------

const B64 = /^[A-Za-z0-9_-]*$/

export function toB64url(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Strict decode: rejects anything that is not the one canonical spelling. */
export function fromB64url(text: string): Uint8Array {
  if (!B64.test(text) || text.length % 4 === 1) throw new HebError('damaged', 'not base64url')
  let bin: string
  try {
    bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  } catch {
    throw new HebError('damaged', 'not base64url')
  }
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  if (toB64url(out) !== text) throw new HebError('damaged', 'non-canonical base64url')
  return out
}

export const ID_BYTES = 12
export const ID_CHARS = 16

export function idToBytes(id: Id): Uint8Array {
  if (id.length !== ID_CHARS) throw new HebError('invalid', 'bad id')
  const b = fromB64url(id)
  if (b.length !== ID_BYTES) throw new HebError('invalid', 'bad id')
  return b
}

export function bytesToId(bytes: Uint8Array): Id {
  if (bytes.length !== ID_BYTES) throw new HebError('invalid', 'bad id')
  return toB64url(bytes)
}

const hexToBytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (h) => parseInt(h, 16))
export const bytesToHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')

// ---- the tuple form ------------------------------------------------------
//
// Both the canonical encoding (for IDs) and the packed encoding (for links)
// use the same positional layout. They differ only in how a reference is
// written: `ref(id)` returns 12 raw bytes in the canonical form, and may
// return a small number in the packed form (see codec.ts).
//
//   period        [0, root|null, [parents], generation, convenor, startDays,
//                  zone, question, [paragraphs], extras]
//   contribution  [1, period, day, ts, nonce, author, formCode, text,
//                  [targets], extras]
//   target        [0, period, index] paragraph · [1, contribution] · [2, period] question
//   extras        map of small numbers to values. Period: 1 title, 2 return URL,
//                 3 opening collection (IDs carried forward, in ID order).
//                 Contribution: 1 sources, 2 corrects, 3 tags. 16 and above: unknown, kept.

export type RefWriter = (id: Id) => unknown

export const EXTRA_UNKNOWN_FROM = 16

export function toTuple(rec: Omit<Rec, 'id'> & { id?: Id }, ref: RefWriter): unknown[] {
  const extras = new Map<number, unknown>(rec.extra ?? [])
  if (rec.kind === 'period') {
    const p = rec as Omit<Period, 'id'>
    if (p.title !== undefined) extras.set(1, p.title)
    if (p.returnUrl !== undefined) extras.set(2, p.returnUrl)
    if (p.opening?.length) extras.set(3, p.opening.map(idToBytes))
    const days = dateToDays(p.start)
    if (days === null) throw new HebError('invalid', 'bad start date')
    return [0, p.root === null ? null : ref(p.root), p.parents.map(ref), p.generation, p.convenor,
      days, p.zone, p.question, p.paragraphs, extras]
  }
  const c = rec as Omit<Contribution, 'id'>
  if (c.sources !== undefined) extras.set(1, c.sources)
  if (c.corrects !== undefined) extras.set(2, idToBytes(c.corrects))
  if (c.tags?.length) extras.set(3, c.tags)
  const targets = c.targets.map((t) =>
    t.type === 'paragraph' ? [0, ref(t.period), t.index] : t.type === 'contribution' ? [1, ref(t.id)] : [2, ref(t.period)])
  return [1, ref(c.period), c.day, c.ts, hexToBytes(c.nonce), c.author, FORMS.indexOf(c.form), c.text, targets, extras]
}

export function canonicalBytes(rec: Omit<Rec, 'id'>): Uint8Array {
  return encode(toTuple(rec, idToBytes))
}

export function computeId(rec: Omit<Rec, 'id'>): Id {
  return bytesToId(sha256(canonicalBytes(rec)).subarray(0, ID_BYTES))
}

// ---- reading a tuple back, with full validation --------------------------

export type RefReader = (value: unknown, want: 'period' | 'contribution') => Id

const bad = (why: string): never => {
  throw new HebError('invalid', why)
}

function str(v: unknown, max: number, what: string, allowEmpty = false): string {
  if (typeof v !== 'string') return bad(`${what}: not text`)
  if (v.length > max) return bad(`${what}: too long`)
  if (!allowEmpty && v.trim() === '') return bad(`${what}: empty`)
  if (v !== v.normalize('NFC')) return bad(`${what}: not normalized`)
  if (/[\u0000-\u0008\u000b-\u001f\u007f]/.test(v)) return bad(`${what}: control characters`)
  return v
}

function int(v: unknown, min: number, max: number, what: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) return bad(`${what}: out of range`)
  return v
}

function list(v: unknown, max: number, what: string): unknown[] {
  if (!Array.isArray(v) || v.length > max) return bad(`${what}: bad list`)
  return v
}

export function safeUrl(v: unknown, what: string): string {
  const s = str(v, LIMITS.urlChars, what)
  let u: URL
  try {
    u = new URL(s)
  } catch {
    return bad(`${what}: not a URL`)
  }
  if (u.protocol !== 'https:' || u.username || u.password) return bad(`${what}: only plain https links`)
  return s
}

function readExtras(v: unknown): Map<number, unknown> {
  if (!(v instanceof Map)) return bad('extras: not a map')
  for (const k of v.keys()) int(k, 1, 1_000, 'extras key')
  return v
}

function unknownExtras(extras: Map<number, unknown>, known: number): Map<number, unknown> | undefined {
  const rest = new Map([...extras].filter(([k]) => k >= EXTRA_UNKNOWN_FROM))
  for (const k of extras.keys()) if (k < EXTRA_UNKNOWN_FROM && k > known) bad('extras: unknown reserved key')
  if (rest.size === 0) return undefined
  if (encode(rest).length > LIMITS.extraBytes) bad('extras: too large')
  return rest
}

/** Turn an untrusted tuple into a validated record with its ID computed. */
// Word limits are exact when a record is created here (`strict`). When reading
// someone else's record a little slack is allowed, because browsers can differ
// slightly in where they see word boundaries, and a reply that was valid where
// it was written must not be refused where it is read.
export function fromTuple(tuple: unknown, ref: RefReader, strict = false): Rec {
  const cap = (limit: number) => (strict ? limit : Math.floor(limit * LIMITS.readSlack))
  const t = list(tuple, 10, 'record')
  if (t.length !== 10) bad('record: wrong shape')
  const extras = readExtras(t[9])
  if (t[0] === 0) {
    const parents = list(t[2], LIMITS.parents, 'parents').map((p) => ref(p, 'period'))
    if (new Set(parents).size !== parents.length) bad('parents: repeated')
    const root = t[1] === null ? null : ref(t[1], 'period')
    const generation = int(t[3], 1, LIMITS.generation, 'generation')
    if (root === null ? parents.length !== 0 || generation !== 1 : parents.length === 0 || generation < 2)
      bad('period: root, parents and generation disagree')
    const zone = str(t[6], LIMITS.zoneChars, 'zone')
    if (!isValidZone(zone)) bad('zone: unknown time zone')
    const paragraphs = list(t[8], LIMITS.paragraphs, 'paragraphs').map((p) => str(p, LIMITS.paragraphChars, 'paragraph'))
    if (paragraphs.length === 0) bad('essay: empty')
    if (paragraphs.reduce((n, p) => n + countWords(p), 0) > cap(LIMITS.essayWords)) bad('essay: over the word limit')
    const body: Omit<Period, 'id'> = {
      kind: 'period', root, parents, generation,
      convenor: str(t[4], LIMITS.nameChars, 'convenor'),
      start: daysToDate(int(t[5], 0, 100_000, 'start date')),
      zone,
      question: str(t[7], LIMITS.questionChars, 'question'),
      paragraphs,
    }
    if (extras.has(1)) body.title = str(extras.get(1), LIMITS.titleChars, 'title')
    if (extras.has(2)) body.returnUrl = safeUrl(extras.get(2), 'return link')
    if (extras.has(3)) {
      if (root === null) bad('opening: only a successor carries material forward')
      const opening = list(extras.get(3), LIMITS.records, 'opening').map((b) => {
        if (!(b instanceof Uint8Array)) bad('opening: not an id')
        return bytesToId(b as Uint8Array)
      })
      if (opening.length === 0 || new Set(opening).size !== opening.length) bad('opening: empty or repeated')
      if (opening.some((id, i) => i > 0 && id <= (opening[i - 1] as string))) bad('opening: not in order')
      body.opening = opening
    }
    const extra = unknownExtras(extras, 3)
    if (extra) body.extra = extra
    return { ...body, id: computeId(body) }
  }
  if (t[0] === 1) {
    const form = FORMS[int(t[6], 0, FORMS.length - 1, 'form')] as Form
    const text = str(t[7], WORD_LIMITS[form] * LIMITS.charsPerWord, 'text')
    if (countWords(text) > cap(WORD_LIMITS[form])) bad('text: over the word limit')
    const nonce = t[4]
    if (!(nonce instanceof Uint8Array) || nonce.length !== 3) bad('nonce: wrong size')
    const targets = list(t[8], LIMITS.targets, 'targets').map((raw): Target => {
      const x = list(raw, 3, 'target')
      if (x[0] === 0 && x.length === 3)
        return { type: 'paragraph', period: ref(x[1], 'period'), index: int(x[2], 0, LIMITS.paragraphs - 1, 'paragraph number') }
      if (x[0] === 1 && x.length === 2) return { type: 'contribution', id: ref(x[1], 'contribution') }
      if (x[0] === 2 && x.length === 2) return { type: 'question', period: ref(x[1], 'period') }
      return bad('target: wrong shape')
    })
    if (targets.length === 0) bad('targets: none')
    if (new Set(targets.map((x) => JSON.stringify(x))).size !== targets.length) bad('targets: repeated')
    const body: Omit<Contribution, 'id'> = {
      kind: 'contribution',
      period: ref(t[1], 'period'),
      day: int(t[2], 1, 7, 'day'),
      ts: int(t[3], 0, 4_102_444_800, 'time'),
      nonce: bytesToHex(nonce as Uint8Array),
      author: str(t[5], LIMITS.nameChars, 'author'),
      form, text, targets,
    }
    if (extras.has(1)) body.sources = list(extras.get(1), LIMITS.sources, 'sources').map((u) => safeUrl(u, 'source'))
    if (extras.has(2)) {
      const c = extras.get(2)
      if (!(c instanceof Uint8Array)) bad('corrects: not an id')
      body.corrects = bytesToId(c as Uint8Array)
    }
    if (extras.has(3)) {
      const tags = list(extras.get(3), LIMITS.tags, 'tags').map((t) => str(t, LIMITS.tagChars, 'tag'))
      if (tags.length === 0 || tags.some((t) => t !== t.trim() || /\s{2,}|\n/.test(t))) bad('tags: empty or untidy')
      if (new Set(tags.map((t) => t.toLowerCase())).size !== tags.length) bad('tags: repeated')
      body.tags = tags
    }
    const extra = unknownExtras(extras, 3)
    if (extra) body.extra = extra
    return { ...body, id: computeId(body) }
  }
  return bad('record: unknown kind')
}

/** Check a record built in this program by passing it through the same door as untrusted input. */
export function seal<T extends Omit<Rec, 'id'>>(body: T): T & { id: Id } {
  const tuple = toTuple(body, idToBytes)
  const rec = fromTuple(tuple, (v) => bytesToId(v as Uint8Array), true)
  return rec as unknown as T & { id: Id }
}
