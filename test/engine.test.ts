import { describe, expect, it } from 'vitest'
import { deflateSync } from 'fflate'
import { encode } from 'cborg'
import { sha256 } from '@noble/hashes/sha2.js'
import {
  tidyLink,
  combine, computeId, countWords, createContribution, createPeriod, createSuccessor, dayOf, decodeLink,
  encodeLink, HebError, inspect, lastDate, LIMITS, linkOrder, statusOf, toB64url, toSet, union, WORD_LIMITS,
  DICTIONARY_V1, FORMS, type Rec, type RecordSet,
} from '../src/engine/index.ts'
import { buildDemo, ESSAY, QUESTION } from '../fixtures/demo.ts'

const at = (iso: string) => Date.parse(iso) / 1000
const code = (fn: () => unknown) => {
  try {
    fn()
  } catch (e) {
    if (e instanceof HebError) return e.code
    throw e
  }
  return 'no error'
}
const ids = (s: RecordSet) => [...s.keys()]
const d = buildDemo()

/** Build a link from raw tuples, bypassing the engine's own checks, to play a hostile sender. */
function forge(tuples: unknown, squeeze = true): string {
  const packed = encode(tuples)
  const z = squeeze ? deflateSync(packed, { level: 9, dictionary: DICTIONARY_V1 }) : packed
  const body = new Uint8Array(4 + z.length)
  body.set(sha256(z).subarray(0, 4))
  body.set(z, 4)
  return 'R1.' + toB64url(body)
}
const periodTuple = (over: Record<number, unknown> = {}) => {
  const t: unknown[] = [0, null, [], 1, 'Host', 20_000, 'UTC', 'A question?', ['One paragraph.'], new Map()]
  for (const [k, v] of Object.entries(over)) t[Number(k)] = v
  return t
}
const replyTuple = (over: Record<number, unknown> = {}) => {
  const t: unknown[] = [1, 0, 1, 20_000 * 86_400 + 60, new Uint8Array(3), 'Guest', 6, 'A reply.', [[2, 0]], new Map()]
  for (const [k, v] of Object.entries(over)) t[Number(k)] = v
  return t
}

describe('words', () => {
  it('counts by the documented rule', () => {
    expect(countWords('')).toBe(0)
    expect(countWords("Don't stop — well-formed, naïve café!")).toBe(6)
    expect(countWords('μῆνιν ἄειδε θεά')).toBe(3)
    expect(countWords('one\n\ntwo   three')).toBe(3)
    expect(countWords('🙂 … ?')).toBe(0)
  })
  it('does not count the address inside a link, or formatting marks', () => {
    expect(countWords('See [this **strong** paper](https://example.org/a/long-path?x=1) now.')).toBe(5)
    expect(countWords('> *quoted* ~~words~~')).toBe(2)
  })
  it('counts composed and decomposed text the same', () => {
    expect(countWords('café olé')).toBe(countWords('café olé'))
  })
  it('the demonstration essay is inside 300–360 words', () => {
    const n = countWords(ESSAY)
    expect(n).toBeGreaterThanOrEqual(300)
    expect(n).toBeLessThanOrEqual(360)
  })
})

describe('clock', () => {
  const tokyo = { start: '2026-12-21', zone: 'Asia/Tokyo' }
  it('opens at local midnight and closes at the start of the eighth date', () => {
    expect(statusOf(tokyo, at('2026-12-20T23:59:59+09:00'))).toBe('upcoming')
    expect(dayOf(tokyo, at('2026-12-21T00:00:00+09:00'))).toBe(1)
    expect(dayOf(tokyo, at('2026-12-27T23:59:59+09:00'))).toBe(7)
    expect(statusOf(tokyo, at('2026-12-27T23:59:59+09:00'))).toBe('open')
    expect(statusOf(tokyo, at('2026-12-28T00:00:00+09:00'))).toBe('closed')
    expect(lastDate(tokyo)).toBe('2026-12-27')
  })
  it('uses the period zone, not the reader zone', () => {
    // 15:30 UTC on the 20th is already the 21st in Tokyo and still the 20th in New York.
    const t = at('2026-12-20T15:30:00Z')
    expect(dayOf(tokyo, t)).toBe(1)
    expect(dayOf({ start: '2026-12-21', zone: 'America/New_York' }, t)).toBe(0)
  })
  it('keeps seven calendar days across daylight saving changes', () => {
    const spring = { start: '2026-03-05', zone: 'America/New_York' } // clocks go forward on 8 March
    expect(dayOf(spring, at('2026-03-08T03:30:00-04:00'))).toBe(4)
    expect(dayOf(spring, at('2026-03-11T23:59:59-04:00'))).toBe(7)
    expect(statusOf(spring, at('2026-03-12T00:00:00-04:00'))).toBe('closed')
    const autumn = { start: '2026-10-29', zone: 'America/New_York' } // clocks go back on 1 November
    expect(dayOf(autumn, at('2026-11-01T01:30:00-04:00'))).toBe(4)
    expect(dayOf(autumn, at('2026-11-01T01:30:00-05:00'))).toBe(4)
    expect(dayOf(autumn, at('2026-11-04T23:59:59-05:00'))).toBe(7)
    expect(statusOf(autumn, at('2026-11-05T00:00:00-05:00'))).toBe('closed')
  })
  it('handles a zone that skipped a whole date', () => {
    // Samoa had no 30 December 2011.
    const apia = { start: '2011-12-28', zone: 'Pacific/Apia' }
    expect(dayOf(apia, at('2011-12-29T23:00:00-10:00'))).toBe(2)
    expect(dayOf(apia, at('2011-12-31T01:00:00+14:00'))).toBe(4)
  })
})

describe('creating', () => {
  it('allows every form on every day', () => {
    for (let day = 1; day <= 7; day++)
      for (const form of FORMS) {
        const c = createContribution({
          period: d.period, author: 'A', form, text: 'Short text.',
          targets: [{ type: 'question', period: d.period.id }],
          now: at(`2026-12-${20 + day}T12:00:00+09:00`),
        })
        expect(c.day).toBe(day)
      }
  })
  it('refuses before the period opens and after it closes', () => {
    const make = (iso: string) => () => createContribution({
      period: d.period, author: 'A', form: 'reply', text: 'x', targets: [{ type: 'question', period: d.period.id }], now: at(iso),
    })
    expect(code(make('2026-12-20T23:59:59+09:00'))).toBe('invalid')
    expect(code(make('2026-12-28T00:00:00+09:00'))).toBe('invalid')
  })
  it('enforces each word limit exactly', () => {
    for (const form of FORMS) {
      const make = (n: number) => () => createContribution({
        period: d.period, author: 'A', form, text: Array(n).fill('word').join(' '),
        targets: [{ type: 'question', period: d.period.id }], now: at('2026-12-22T12:00:00+09:00'),
      })
      expect(code(make(WORD_LIMITS[form]))).toBe('no error')
      expect(code(make(WORD_LIMITS[form] + 1))).toBe('invalid')
    }
  })
  it('enforces the 360-word essay limit exactly', () => {
    const make = (n: number) => () => createPeriod({
      question: 'Q?', essay: Array(n).fill('word').join(' '), convenor: 'H', start: '2026-12-21', zone: 'UTC',
    })
    expect(code(make(360))).toBe('no error')
    expect(code(make(361))).toBe('invalid')
  })
  it('keeps identical text from two people as two records', () => {
    const make = (author: string) => createContribution({
      period: d.period, author, form: 'question', text: 'Why?',
      targets: [{ type: 'question', period: d.period.id }], now: at('2026-12-22T12:00:00+09:00'),
    })
    expect(make('A').id).not.toBe(make('B').id)
    expect(make('A').id).not.toBe(make('A').id) // the random nonce
  })
  it('needs no kind, and carries tags a group makes up for itself', () => {
    const c = createContribution({
      period: d.period, author: 'A', form: 'response', text: 'Just a thought.', tags: [' the  ladder ', 'Lineage', 'lineage'],
      targets: [{ type: 'question', period: d.period.id }], now: at('2026-12-22T12:00:00+09:00'),
    })
    expect(c).toMatchObject({ form: 'response', tags: ['the ladder', 'Lineage'] })
    expect(decodeLink(encodeLink(toSet(c))).records.get(c.id)).toMatchObject({ form: 'response', tags: ['the ladder', 'Lineage'] })
    const make = (tags: string[]) => () => createContribution({
      period: d.period, author: 'A', form: 'response', text: 'x', tags,
      targets: [{ type: 'question', period: d.period.id }], now: at('2026-12-22T12:00:00+09:00'),
    })
    expect(code(make(['a', 'b', 'c', 'd']))).toBe('no error')
    expect(code(make(['a', 'b', 'c', 'd', 'e']))).toBe('invalid')
    expect(code(make(['x'.repeat(25)]))).toBe('invalid')
  })
  it('rejects unsafe source links', () => {
    const make = (url: string) => () => createContribution({
      period: d.period, author: 'A', form: 'evidence', text: 'See this.', sources: [url],
      targets: [{ type: 'question', period: d.period.id }], now: at('2026-12-22T12:00:00+09:00'),
    })
    expect(code(make('https://example.org/paper'))).toBe('no error')
    for (const u of ['javascript:alert(1)', 'http://example.org', 'data:text/html,x', 'https://user:pw@example.org', 'not a url'])
      expect(code(make(u))).toBe('invalid')
  })
})

describe('links', () => {
  const all = toSet(d.period, d.distinction, d.objection, d.reply)
  it('round-trips every record with the same IDs', () => {
    const back = decodeLink(encodeLink(all))
    expect(back.kind).toBe('R')
    expect(new Map([...back.records].sort())).toEqual(new Map([...all].sort()))
    expect(decodeLink(encodeLink(toSet(d.period))).kind).toBe('H')
  })
  it('does not store IDs: each is recomputed from content', () => {
    for (const rec of decodeLink(encodeLink(all)).records.values()) {
      const { id, ...body } = rec
      expect(computeId(body as Omit<Rec, 'id'>)).toBe(id)
    }
  })
  it('gives the same link for the same set, whatever order it was built in', () => {
    const shuffled = new Map([...all].reverse())
    expect(encodeLink(shuffled)).toBe(encodeLink(all))
  })
  it('opens from a whole URL, a fragment or a bare payload', () => {
    const p = encodeLink(all)
    for (const s of [p, '#' + p, `https://example.org/h/#${p}`, `  https://example.org/h/001/v1/#${p}\n`])
      expect(decodeLink(s).records.size).toBe(4)
  })
  it('carries a reply alone, naming what it answers', () => {
    const alone = decodeLink(encodeLink(toSet(d.reply))).records
    expect(alone.size).toBe(1)
    expect(inspect(alone).missing.sort()).toEqual([d.period.id, d.distinction.id, d.objection.id].sort())
  })
  it('recognises every cut-off link', () => {
    const p = encodeLink(all)
    for (let n = 0; n < p.length; n++) {
      const c = code(() => decodeLink(p.slice(0, n)))
      expect(['empty', 'damaged'], `cut at ${n}`).toContain(c)
    }
  })
  it('recognises every single-character change', () => {
    const p = encodeLink(toSet(d.period, d.distinction))
    for (let i = 3; i < p.length; i++) {
      const swapped = p.slice(0, i) + (p[i] === 'A' ? 'B' : 'A') + p.slice(i + 1)
      expect(code(() => decodeLink(swapped)), `changed at ${i}`).toBe('damaged')
    }
  })
  it('reads a link that was roughed up on the way', () => {
    const p = encodeLink(all)
    const url = 'https://7.hebdomad.io/h/#' + p
    const cases: Record<string, string> = {
      'full stop after': url + '.',
      'bracket after': '(' + url + ')',
      'comma after': url + ', thanks',
      'angle brackets': '<' + url + '>',
      'tracking text after': url + '?utm_source=mail',
      'more tracking text': url + '&fbclid=abc',
      'encoded hash sign': url.replace('#', '%23'),
      'wrapped lines': url.replace(/(.{76})/g, '$1\n'),
      'wrapped lines, then words': url.replace(/(.{76})/g, '$1\r\n') + '\nThanks\nTobias',
      'mail soft breaks': url.replace(/(.{75})/g, '$1=\n'),
      'quoted in a reply': '> ' + url.replace(/(.{72})/g, '$1\n> '),
      'a stray space': url.slice(0, 600) + ' ' + url.slice(600),
      'spaces as %20': url.slice(0, 600) + '%20' + url.slice(600),
    }
    for (const [name, text] of Object.entries(cases)) {
      expect(ids(decodeLink(text).records), name).toEqual(ids(all))
      expect(tidyLink(text), name).toBe(p)
    }
    // A cut-off link is still refused, whatever follows it.
    expect(code(() => decodeLink(url.slice(0, -40) + '\nThanks'))).toBe('damaged')
    expect(code(() => decodeLink(url.slice(0, -40) + '.'))).toBe('damaged')
  })
  it('names a newer version instead of guessing', () => {
    const p = encodeLink(all)
    expect(code(() => decodeLink('R2.' + p.slice(3)))).toBe('version')
    expect(code(() => decodeLink('H9.' + p.slice(3)))).toBe('version')
    expect(code(() => decodeLink('X1.' + p.slice(3)))).toBe('damaged')
    expect(code(() => decodeLink(''))).toBe('empty')
    expect(code(() => decodeLink('https://example.org/h/'))).toBe('damaged')
    expect(code(() => decodeLink('hello world'))).toBe('damaged')
  })
  it('uses the plain-words message for a damaged link', () => {
    expect.assertions(1)
    try {
      decodeLink(encodeLink(all).slice(0, 200))
    } catch (e) {
      expect((e as Error).message).toBe('This link is incomplete. Ask the sender for it again.')
    }
  })
})

describe('hostile input', () => {
  it('accepts a well-formed forged link, so the forging helper is sound', () => {
    expect(decodeLink(forge([periodTuple(), replyTuple()])).records.size).toBe(2)
  })
  it('stops a payload that expands past the size cap', () => {
    const bomb = forge(new Uint8Array(40 * 1024 * 1024))
    expect(bomb.length).toBeLessThan(LIMITS.linkPayloadChars)
    expect(code(() => decodeLink(bomb))).toBe('too-large')
  })
  it('refuses an over-long link before decoding it', () => {
    expect(code(() => decodeLink('R1.' + 'A'.repeat(LIMITS.linkPayloadChars + 1)))).toBe('too-large')
  })
  it('refuses too many records', () => {
    expect(code(() => decodeLink(forge(Array(LIMITS.records + 1).fill(periodTuple()))))).toBe('invalid')
  })
  it('refuses deep nesting and non-documents', () => {
    let deep: unknown = 0
    for (let i = 0; i < 5_000; i++) deep = [deep]
    for (const junk of [deep, 'text', 7, [], [[]], [new Map()], [periodTuple().slice(0, 9)], null])
      expect(code(() => decodeLink(forge(junk)))).toBe('invalid')
  })
  it('refuses bytes that are not compressed data', () => {
    expect(code(() => decodeLink(forge([periodTuple()], false)))).toBe('damaged')
  })
  const cases: [string, unknown[]][] = [
    ['unknown time zone', periodTuple({ 6: 'Mars/Olympus' })],
    ['essay far over 360 words', periodTuple({ 8: [Array(397).fill('w').join(' ')] })],
    ['empty essay', periodTuple({ 8: [] })],
    ['first period with a generation above 1', periodTuple({ 3: 2 })],
    ['first period with a parent', periodTuple({ 2: [new Uint8Array(12)] })],
    ['successor with no parent', periodTuple({ 1: new Uint8Array(12), 3: 2 })],
    ['control characters in a name', periodTuple({ 4: 'Ho\u0000st' })],
    ['un-normalized text', periodTuple({ 7: 'café?' })],
    ['a javascript return link', periodTuple({ 9: new Map([[2, 'javascript:alert(1)']]) })],
    ['an unknown reserved field', periodTuple({ 9: new Map([[7, 'x']]) })],
    ['an oversized unknown field', periodTuple({ 9: new Map([[20, 'x'.repeat(3_000)]]) })],
  ]
  it.each(cases)('refuses a period with %s', (_, tuple) => {
    expect(code(() => decodeLink(forge([tuple])))).toBe('invalid')
  })
  const replies: [string, unknown[]][] = [
    ['day 8', replyTuple({ 2: 8 })],
    ['day 0', replyTuple({ 2: 0 })],
    ['an unknown form', replyTuple({ 6: 9 })],
    ['a repeated tag', replyTuple({ 9: new Map([[3, ['a', 'A']]]) })],
    ['an untidy tag', replyTuple({ 9: new Map([[3, [' a']]]) })],
    ['text far over its word limit', replyTuple({ 7: Array(397).fill('w').join(' ') })],
    ['no target', replyTuple({ 8: [] })],
    ['a repeated target', replyTuple({ 8: [[2, 0], [2, 0]] })],
    ['a reference to itself or later', replyTuple({ 1: 1 })],
    ['a reference of the wrong kind', replyTuple({ 8: [[1, 0]] })],
    ['a fractional reference', replyTuple({ 1: 0.5 })],
    ['a short ID', replyTuple({ 1: new Uint8Array(11) })],
    ['a wrong-size nonce', replyTuple({ 4: new Uint8Array(4) })],
    ['a data: source', replyTuple({ 9: new Map([[1, ['data:text/html,x']]]) })],
    ['raw HTML where a link belongs', replyTuple({ 9: new Map([[1, ['<iframe src=x>']]]) })],
  ]
  it.each(replies)('refuses a reply with %s', (_, tuple) => {
    expect(code(() => decodeLink(forge([periodTuple(), tuple])))).toBe('invalid')
  })
  it('reads a record a few words over, in case another browser counted differently', () => {
    expect(decodeLink(forge([periodTuple({ 8: [Array(396).fill('w').join(' ')] })])).records.size).toBe(1)
    expect(decodeLink(forge([periodTuple(), replyTuple({ 7: Array(198).fill('w').join(' ') })])).records.size).toBe(2)
  })
  it('keeps unknown future fields, so the ID does not change', () => {
    const link = forge([periodTuple({ 9: new Map([[20, 'from a later version']]) })])
    const once = decodeLink(link).records
    const again = decodeLink(encodeLink(once)).records
    expect(ids(again)).toEqual(ids(once))
    expect([...again.values()][0]?.extra?.get(20)).toBe('from a later version')
    expect(ids(once)).not.toEqual(ids(decodeLink(forge([periodTuple()])).records))
  })
  it('stores markup as inert text', () => {
    const c = createContribution({
      period: d.period, author: '<b>x</b>', form: 'reply', text: '<script>alert(1)</script>',
      targets: [{ type: 'question', period: d.period.id }], now: at('2026-12-22T12:00:00+09:00'),
    })
    expect(decodeLink(encodeLink(toSet(c))).records.get(c.id)).toMatchObject({ text: '<script>alert(1)</script>' })
  })
})

describe('combining', () => {
  const a = toSet(d.period, d.distinction)
  const b = toSet(d.period, d.objection)
  const c = toSet(d.reply)
  it('is the same in any order and any grouping, and repeating changes nothing', () => {
    const want = ids(union(a, b, c))
    expect(want).toHaveLength(4)
    for (const sets of [[a, b, c], [c, b, a], [b, a, c], [a, c, b]]) expect(ids(union(...sets))).toEqual(want)
    expect(ids(union(union(a, b), c))).toEqual(want)
    expect(ids(union(a, union(b, c)))).toEqual(want)
    expect(ids(union(a, a, b, b, c, union(a, b, c)))).toEqual(want)
    expect(encodeLink(union(c, b, a))).toBe(encodeLink(union(a, union(b, c))))
  })
  it('holds for random subsets', () => {
    const pool = [d.period, d.distinction, d.objection, d.reply]
    let seed = 7
    const rand = () => (seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648) / 2_147_483_648
    const pick = () => toSet(...pool.filter(() => rand() < 0.5))
    for (let i = 0; i < 300; i++) {
      const [x, y, z] = [pick(), pick(), pick()]
      expect(ids(union(x, y))).toEqual(ids(union(y, x)))
      expect(ids(union(union(x, y), z))).toEqual(ids(union(x, union(y, z))))
      expect(ids(union(x, x))).toEqual(ids(union(x)))
    }
  })
  it('walks the first exchange: two independent replies, combined, then answered', () => {
    const invitation = encodeLink(toSet(d.period))
    const reader1 = decodeLink(invitation).records
    const reader2 = decodeLink(invitation).records
    const link1 = encodeLink(union(reader1, toSet(d.distinction)))
    const link2 = encodeLink(union(reader2, toSet(d.objection)))
    const third = combine(decodeLink(link1).records, decodeLink(link2).records)
    expect(third.added).toEqual([d.objection.id])
    expect(third.duplicates).toEqual([d.period.id])
    expect(third.report).toMatchObject({ periods: 1, contributions: 2, missing: [], issues: [] })
    const fourth = decodeLink(encodeLink(union(third.records, toSet(d.reply)))).records
    expect(inspect(fourth)).toMatchObject({ periods: 1, contributions: 3, missing: [], issues: [], roots: [d.period.id] })
    const reply = fourth.get(d.reply.id)
    expect(reply).toMatchObject({ day: 4, author: 'Amara Dey' })
    expect(fourth.get(d.distinction.id)).toMatchObject({ day: 2, targets: [{ type: 'paragraph', index: 2 }] })
    expect(fourth.get(d.objection.id)).toMatchObject({ day: 3, targets: [{ type: 'paragraph', index: 4 }] })
  })
  it('lists what is missing instead of dropping it', () => {
    const r = combine(toSet(d.reply), toSet(d.distinction))
    expect(r.records.size).toBe(2)
    expect(r.report.missing.sort()).toEqual([d.period.id, d.objection.id].sort())
    expect(r.report.issues.map((i) => i.code).sort()).toEqual(['missing-period', 'missing-period', 'missing-target', 'missing-target'])
  })
  it('refuses unrelated conversations and leaves the inputs untouched', () => {
    const other = createPeriod({ question: 'Another?', essay: 'Different essay.', convenor: 'X', start: '2026-12-21', zone: 'UTC' })
    const before = ids(a)
    expect(code(() => combine(a, toSet(other)))).toBe('unrelated')
    expect(ids(a)).toEqual(before)
  })
  it('flags a day that disagrees with the time, and a paragraph that is not there', () => {
    const wrongDay = forgeReply({ 2: 5 })
    expect(inspect(union(toSet(d.period), wrongDay)).issues.map((i) => i.code)).toEqual(['day'])
    const noPara = forgeReply({ 8: [[0, 0, 20]] })
    expect(inspect(union(toSet(d.period), noPara)).issues.map((i) => i.code)).toEqual(['paragraph'])
  })
  function forgeReply(over: Record<number, unknown>) {
    const p = d.period
    const tuples = [
      [0, null, [], 1, p.convenor, Date.parse(p.start) / 86_400_000, p.zone, p.question, p.paragraphs, new Map([[1, p.title]])],
      replyTuple({ 3: at('2026-12-22T09:00:00+09:00'), 2: 2, ...over }),
    ]
    const got = decodeLink(forge(tuples)).records
    expect(got.has(p.id)).toBe(true)
    return got
  }
})

describe('generations', () => {
  const next = (parents: ReturnType<typeof createPeriod>[], title: string, start: string) =>
    createSuccessor(parents, { question: QUESTION, essay: `Opening text for ${title}.`, convenor: 'Demonstration', start, zone: 'Asia/Tokyo', title })
  const I = d.period
  const IIa = next([I], 'Branch A', '2027-01-04')
  const IIb = next([I], 'Branch B', '2027-01-11')
  const III = next([IIa, IIb], 'Convened', '2027-02-01')
  const IV = next([III], 'Continued', '2027-03-01')
  const V = next([IV], 'Fifth', '2027-04-05')
  const VI = next([V], 'Sixth', '2027-05-03')
  it('numbers branches, convening and continuing', () => {
    expect([I, IIa, IIb, III, IV, V, VI].map((p) => p.generation)).toEqual([1, 2, 2, 3, 4, 5, 6])
    expect(IIa.id).not.toBe(IIb.id)
    expect(next([IIa, IV], 'Unequal', '2027-06-07').generation).toBe(5)
  })
  it('combining two branches for reading does not advance the generation', () => {
    const r = combine(toSet(I, IIa), toSet(I, IIb))
    expect(Math.max(...[...r.records.values()].map((p) => (p.kind === 'period' ? p.generation : 0)))).toBe(2)
    expect(r.report.issues).toEqual([])
  })
  it('a remark from IV Day 3 keeps its origin when carried into VI', () => {
    const remark = createContribution({
      period: IV, author: 'Ines Varga', form: 'annotation', text: 'Noted on the third day.',
      targets: [{ type: 'contribution', id: d.objection.id }], now: at('2027-03-03T10:00:00+09:00'),
    })
    const edition = union(toSet(I, IIa, IIb, III, IV, V, VI), toSet(d.objection, remark))
    const carried = decodeLink(encodeLink(edition)).records
    expect(inspect(carried)).toMatchObject({ roots: [I.id], missing: [], issues: [], periods: 7, contributions: 2 })
    const got = carried.get(remark.id)
    expect(got).toMatchObject({ period: IV.id, day: 3 })
    expect(carried.get(IV.id)).toMatchObject({ generation: 4 })
    const target = carried.get(d.objection.id)
    expect(target).toMatchObject({ period: I.id, day: 3 })
  })
  it('carries a chosen selection forward and links back to what it split from', () => {
    const II = createSuccessor([I], {
      question: QUESTION, essay: 'A narrower opening.', convenor: 'Amara Dey', start: '2027-01-04', zone: 'Asia/Tokyo',
      title: 'What a tradition must be able to say', opening: [d.objection.id, d.distinction.id, d.objection.id],
    })
    expect(II).toMatchObject({ generation: 2, parents: [I.id], root: I.id, opening: [d.distinction.id, d.objection.id].sort() })
    // The compressed link: the new period and the two chosen responses, without the first essay or the third reply.
    const compressed = decodeLink(encodeLink(toSet(II, d.distinction, d.objection))).records
    expect(compressed.get(II.id)).toMatchObject({ opening: II.opening, parents: [I.id] })
    expect(inspect(compressed).missing).toEqual([I.id])
    expect(inspect(union(compressed, toSet(I)))).toMatchObject({ missing: [], issues: [], roots: [I.id] })
    expect(inspect(toSet(I, II)).issues.map((i) => i.code)).toEqual(['missing-opening', 'missing-opening'])
    expect(encodeLink(toSet(II, d.distinction, d.objection)).length).toBeLessThan(encodeLink(toSet(I, II, d.distinction, d.objection, d.reply)).length)
  })
  it('refuses an opening collection on a first period, or one that is out of order', () => {
    const first = (extras: Map<number, unknown>) => [0, null, [], 1, 'H', 20_000, 'UTC', 'Q?', ['Text.'], extras]
    const second = (extras: Map<number, unknown>) => [0, 0, [0], 2, 'H', 20_010, 'UTC', 'Q?', ['Text.'], extras]
    const a = new Uint8Array(12).fill(1), b = new Uint8Array(12).fill(2)
    expect(code(() => decodeLink(forge([first(new Map([[3, [a]]]))])))).toBe('invalid')
    expect(decodeLink(forge([first(new Map()), second(new Map([[3, [a, b]]]))])).records.size).toBe(2)
    expect(code(() => decodeLink(forge([first(new Map()), second(new Map([[3, [b, a]]]))])))).toBe('invalid')
    expect(code(() => decodeLink(forge([first(new Map()), second(new Map([[3, [a, a]]]))])))).toBe('invalid')
  })
  it('refuses to convene from unrelated conversations', () => {
    const other = createPeriod({ question: 'Another?', essay: 'Different essay.', convenor: 'X', start: '2026-12-21', zone: 'UTC' })
    expect(code(() => next([I, other], 'Mixed', '2027-06-07'))).toBe('unrelated')
  })
  it('flags a forged generation number and a missing parent', () => {
    const forged = decodeLink(forge([
      [0, null, [], 1, 'H', 20_000, 'UTC', 'Q?', ['Text.'], new Map()],
      [0, 0, [0], 5, 'H', 20_010, 'UTC', 'Q?', ['Text.'], new Map()],
    ])).records
    expect(inspect(forged).issues.map((i) => i.code)).toEqual(['generation'])
    expect(inspect(toSet(III)).issues.map((i) => i.code)).toEqual(['missing-parent', 'missing-parent'])
  })
  it('writes periods before contributions, oldest first', () => {
    const order = linkOrder(toSet(d.reply, III, d.distinction, I, IIa, IIb)).map((r) => r.id)
    expect(order.slice(0, 2)).toEqual([I.id, [IIa.id, IIb.id].sort()[0]])
    expect(order.slice(-2)).toEqual([d.distinction.id, d.reply.id])
  })
})

describe('the 1787 example', async () => {
  const { readFileSync } = await import('node:fs')
  const { FED_ESSAY, FED_REPLIES } = await import('../fixtures/federalist.ts')
  const flat = (t: string) => t.replace(/\s+/g, ' ').trim()
  const brutus = flat(readFileSync(new URL('../fixtures/sources/brutus-1.txt', import.meta.url), 'utf8'))
  const publius = flat(readFileSync(new URL('../fixtures/sources/federalist-10.txt', import.meta.url), 'utf8'))

  it('quotes Brutus No. 1 word for word, within the essay limit', () => {
    for (const p of FED_ESSAY) expect(brutus).toContain(p)
    expect(countWords(FED_ESSAY.join(' '))).toBeLessThanOrEqual(LIMITS.essayWords)
  })
  it('quotes The Federalist No. 10 word for word', () => {
    expect(FED_REPLIES.length).toBe(6)
    for (const r of FED_REPLIES) expect(publius).toContain(r.text)
  })
})
