import {
  combine, createContribution, createPeriod, dateToDays, daysToDate, decodeLink, encodeLink, HebError, localDate, tidyLink, toSet, union,
  type Contribution, type Id, type Period, type Rec, type RecordSet, type Target,
} from '../engine/index.ts'
import { FED_CONVENOR, FED_ESSAY, FED_NOTE, FED_QUESTION, FED_REPLIER, FED_REPLIES, FED_TITLE } from '../../fixtures/federalist.ts'

export const BASE = import.meta.env.BASE_URL
export const LONG_LINK = 2_000

export type Page = '' | 'create/' | 'h/' | 'combine/' | 'next/'
export const pathTo = (page: Page, payload?: string) =>
  `${BASE}${page}${payload ? '#' + payload : ''}`
export const urlTo = (page: Page, payload?: string) =>
  `${location.origin}${pathTo(page, payload)}`

export const nowSeconds = () => Math.floor(Date.now() / 1000)

const NUMERALS: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
export function roman(n: number): string {
  let out = ''
  for (const [v, s] of NUMERALS) while (n >= v) { out += s; n -= v }
  return out
}

const day = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' })
const dayMonth = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', day: 'numeric', month: 'short' })
const full = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const asDate = (date: string) => new Date(`${date}T00:00:00Z`)
export const weekday = (date: string) => day.format(asDate(date))
export const shortDate = (date: string) => dayMonth.format(asDate(date))
export const longDate = (date: string) => full.format(asDate(date))
export const addDays = (date: string, n: number) => daysToDate((dateToDays(date) ?? 0) + n)

export function snippet(text: string, words = 12): string {
  const parts = text.split(/\s+/)
  return parts.length <= words ? text : parts.slice(0, words).join(' ') + '…'
}

/** Every Hebdomad payload found in a block of pasted text, in order, without repeats. */
export function extractLinks(text: string): string[] {
  // Each link runs from its tag to the next link's tag, so one that was wrapped
  // over several lines can be put back together. One that cannot be read is
  // passed on as it was found, to be reported.
  const starts = [...text.matchAll(/(?<![A-Za-z0-9_-])[A-Z]\d+\.[A-Za-z0-9_-]{8,}/g)]
  const links = starts.map((m, i) => {
    try { return tidyLink(text.slice(m.index, starts[i + 1]?.index)) } catch { return m[0] }
  })
  return [...new Set(links)]
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

// Storage that never throws. If the browser refuses, values live in memory for this visit.
const memory = new Map<string, string>()
export const store = {
  get(key: string): string {
    try {
      return localStorage.getItem(key) ?? memory.get(key) ?? ''
    } catch {
      return memory.get(key) ?? ''
    }
  },
  set(key: string, value: string) {
    memory.set(key, value)
    try {
      if (value === '') localStorage.removeItem(key)
      else localStorage.setItem(key, value)
    } catch { /* memory only */ }
  },
}

export const formTitle = (form: string) => form[0]?.toUpperCase() + form.slice(1)
export const INVITATIONS: Record<string, string> = {
  question: 'What needs clarification?',
  annotation: 'What do you notice here?',
  distinction: 'Which ideas should we separate?',
  evidence: 'What example or source bears on this claim?',
  objection: 'Where does the argument fail?',
  extension: 'Where could the argument lead?',
  reply: 'How do you answer the selected contributions?',
  response: 'What do you want to say?',
  synthesis: 'What have you concluded so far?',
}

export const sameTarget = (a: Target, b: Target) => JSON.stringify(a) === JSON.stringify(b)

/** A moment that falls on the given calendar date in the given zone (about midday). */
function middayOn(date: string, zone: string): number {
  let t = (dateToDays(date) ?? 0) * 86_400 + 43_200
  for (let i = 0; i < 4 && localDate(t, zone) !== date; i++) t += localDate(t, zone) < date ? 21_600 : -21_600
  return t
}

/**
 * The labeled demonstration, dated so that today is Day 4 in the visitor's
 * own time zone and two fictional readers have already replied.
 */
export function demoRecords(): { set: RecordSet; period: Period; replies: Contribution[] } {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const start = addDays(localDate(nowSeconds(), zone), -3)
  const period = createPeriod({ question: FED_QUESTION, essay: FED_ESSAY.join('\n\n'), convenor: FED_CONVENOR, start, zone, title: FED_TITLE })
  const whole: Target = { type: 'question', period: period.id }
  const replies = [
    createContribution({ period, author: 'A note from Hebdomad', form: 'response', text: FED_NOTE, nonce: '000001', targets: [whole],
      now: middayOn(start, zone) - 3600 }),
    ...FED_REPLIES.map((r, i) => createContribution({
      period, author: FED_REPLIER, form: r.kind ?? 'response', text: r.text, tags: r.tags, nonce: `0a0b${(i + 16).toString(16)}`,
      targets: [r.paragraph === null ? whole : { type: 'paragraph', period: period.id, index: r.paragraph }],
      now: middayOn(addDays(start, r.day - 1), zone) + i * 60,
    })),
  ]
  return { set: toSet(period, ...replies), period, replies }
}

export const demoLink = () => pathTo('h/', encodeLink(demoRecords().set))
export const isPeriod = (r: Rec | undefined): r is Period => r?.kind === 'period'

// ---- look and feel -------------------------------------------------------

// Nord: polar night, snow storm, frost and aurora. Darkened a step where white text sits on top.
export const FORM_LOOK: Record<string, { glyph: string; color: string }> = {
  question: { glyph: '?', color: '#a9822f' },
  annotation: { glyph: '✎', color: '#4c566a' },
  distinction: { glyph: '≠', color: '#96708f' },
  evidence: { glyph: '◆', color: '#6c9457' },
  objection: { glyph: '!', color: '#bf616a' },
  extension: { glyph: '→', color: '#5e81ac' },
  reply: { glyph: '↩', color: '#5a9896' },
  synthesis: { glyph: 'Σ', color: '#c2703f' },
  response: { glyph: '·', color: '#81a1c1' },
}
export const KINDS = ['question', 'annotation', 'distinction', 'evidence', 'objection', 'extension', 'reply', 'synthesis'] as const

const NAME_COLORS = ['#5e81ac', '#bf616a', '#c2703f', '#6c9457', '#96708f', '#5a9896', '#a9822f', '#4c566a', '#7189b0', '#a35a73']
export const hashOf = (text: string) => {
  let h = 2166136261
  for (const ch of text.trim().toLowerCase()) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619)
  return h >>> 0
}
/** A steady color for a name or tag, so it looks the same everywhere. */
export const nameColor = (name: string) => NAME_COLORS[hashOf(name) % NAME_COLORS.length] as string
export const initialOf = (name: string) => [...name.trim()][0]?.toUpperCase() ?? '?'

// Small interface sounds, made in the browser. Off with one tap, and remembered.
let audio: AudioContext | undefined
export const sound = {
  get on() { return store.get('heb.sound') === 'on' },
  set on(v: boolean) { store.set('heb.sound', v ? 'on' : 'off') },
  play(kind: 'tap' | 'pick' | 'back' | 'done') {
    if (!this.on) return
    try {
      audio ??= new AudioContext()
      const notes = { tap: [660], pick: [740, 990], back: [520, 390], done: [660, 880, 1320] }[kind]
      notes.forEach((freq, i) => {
        const t = audio!.currentTime + i * 0.07
        const osc = audio!.createOscillator()
        const gain = audio!.createGain()
        osc.type = 'triangle'
        osc.frequency.value = freq
        gain.gain.setValueAtTime(0.0001, t)
        gain.gain.exponentialRampToValueAtTime(0.09, t + 0.01)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
        osc.connect(gain).connect(audio!.destination)
        osc.start(t)
        osc.stop(t + 0.14)
      })
    } catch { /* no sound available */ }
  },
}

/** A period and every ancestor of it that is present in the set. */
export function withAncestors(set: RecordSet, start: Period[]): Period[] {
  const seen = new Map<string, Period>()
  const walk = (p: Period) => {
    if (seen.has(p.id)) return
    seen.set(p.id, p)
    for (const id of p.parents) {
      const parent = set.get(id)
      if (isPeriod(parent)) walk(parent)
    }
  }
  start.forEach(walk)
  return [...seen.values()]
}

// ---- pasted links, described in plain words --------------------------------

export interface Found {
  link: string
  status: 'new' | 'same' | 'other' | 'bad'
  text: string
  records?: Map<Id, Rec>
}

const listNames = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

/** What a set of records adds, as a reader would say it. */
export function describeNew(added: Rec[]): string {
  const parts: string[] = []
  for (const r of added) {
    if (r.kind !== 'period') continue
    parts.push(r.generation === 1 ? `the essay “${snippet(r.question, 8)}”` : `Hebdomad ${roman(r.generation)}${r.title ? ` “${r.title}”` : ''}`)
  }
  const replies = added.filter((r): r is Contribution => r.kind === 'contribution')
  const names = [...new Set(replies.map((c) => c.author))]
  if (replies.length === 1) parts.push(`a response from ${names[0]}`)
  else if (replies.length > 1) parts.push(`${replies.length} responses from ${listNames(names)}`)
  const text = parts.join(' and ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * Reads every Hebdomad link in a pasted message. Each is compared with what
 * came before it (starting from `base`, what the reader already has), so the
 * list can say what each link adds. Nothing is dropped without a reason.
 */
export function readLinks(text: string, base: RecordSet | null): { found: Found[]; all: Map<Id, Rec>; added: number } {
  let all = new Map<Id, Rec>(base ? [...union(base)] : [])
  const start = all.size
  const found: Found[] = []
  for (const link of extractLinks(text)) {
    let records: Map<Id, Rec>
    try {
      records = decodeLink(link).records
    } catch (e) {
      found.push({ link, status: 'bad', text: e instanceof HebError ? e.message : 'This link could not be read.' })
      continue
    }
    try {
      if (all.size > 0) combine(all, records)
    } catch {
      found.push({ link, status: 'other', text: 'This one is from a different conversation, so it was left out.' })
      continue
    }
    const added = [...records.values()].filter((r) => !all.has(r.id))
    if (added.length === 0) found.push({ link, status: 'same', text: 'Nothing new in this one. You already have it.', records })
    else found.push({ link, status: 'new', text: describeNew(added), records })
    all = union(all, records)
  }
  return { found, all, added: all.size - start }
}

/** Reads the clipboard when the browser allows it. */
export async function pasteText(): Promise<string | null> {
  try {
    return await navigator.clipboard.readText()
  } catch {
    return null
  }
}
