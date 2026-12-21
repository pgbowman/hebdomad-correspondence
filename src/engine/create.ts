// Making new records. Everything built here goes through the same checks as
// untrusted input (records.ts `seal`), so a record this program can create
// is always one it can read back.
import { HebError } from './errors.ts'
import { dayOf, statusOf } from './clock.ts'
import { WORD_LIMITS, type Form } from './limits.ts'
import { rootOf } from './merge.ts'
import { bytesToHex, seal, type Contribution, type Id, type Period, type Target } from './records.ts'
import { countWords, normalizeText } from './words.ts'

export interface EssayInput {
  question: string
  essay: string // paragraphs separated by a blank line
  convenor: string
  start: string
  zone: string
  title?: string
  returnUrl?: string
}

export function splitParagraphs(essay: string): string[] {
  return normalizeText(essay).split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').trim()).filter((p) => p !== '')
}

function optional<T extends object>(body: T, extras: Record<string, string | undefined>): T {
  for (const [k, v] of Object.entries(extras)) if (v !== undefined && v.trim() !== '') Object.assign(body, { [k]: normalizeText(v) })
  return body
}

/** Open the first Hebdomad of a new conversation. */
export function createPeriod(input: EssayInput): Period {
  return seal(optional<Omit<Period, 'id'>>({
    kind: 'period', root: null, parents: [], generation: 1,
    convenor: normalizeText(input.convenor), start: input.start, zone: input.zone,
    question: normalizeText(input.question), paragraphs: splitParagraphs(input.essay),
  }, { title: input.title, returnUrl: input.returnUrl }))
}

/**
 * Open a successor. One parent continues or branches; several parents convene.
 * Its generation is one more than the highest generation among its parents.
 */
export function createSuccessor(parents: Period[], input: EssayInput & { opening?: Id[] }): Period {
  if (parents.length === 0) throw new HebError('invalid', 'a successor needs a parent')
  const roots = new Set(parents.map(rootOf))
  if (roots.size !== 1) throw new HebError('unrelated')
  return seal(optional<Omit<Period, 'id'>>({
    kind: 'period', root: [...roots][0] as Id,
    parents: parents.map((p) => p.id).sort(),
    generation: 1 + Math.max(...parents.map((p) => p.generation)),
    convenor: normalizeText(input.convenor), start: input.start, zone: input.zone,
    question: normalizeText(input.question), paragraphs: splitParagraphs(input.essay),
    ...(input.opening?.length ? { opening: [...new Set(input.opening)].sort() } : {}),
  }, { title: input.title, returnUrl: input.returnUrl }))
}

export interface ContributionInput {
  period: Period
  author: string
  form: Form
  text: string
  targets: Target[]
  /** Seconds since the epoch. The day is worked out from this and the period's zone. */
  now: number
  sources?: string[]
  corrects?: Id
  tags?: string[]
  /** Tests may fix this; otherwise three random bytes. */
  nonce?: string
}

/** Tidy tags: trimmed, single-spaced, no repeats whatever the capitals. */
export function cleanTags(tags: string[]): string[] {
  const out: string[] = []
  for (const raw of tags) {
    const t = normalizeText(raw).replace(/\s+/g, ' ')
    if (t !== '' && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t)
  }
  return out
}

export interface Draft {
  words: number
  limit: number
  over: boolean
}

export function measureDraft(form: Form, text: string): Draft {
  const words = countWords(text)
  return { words, limit: WORD_LIMITS[form], over: words > WORD_LIMITS[form] }
}

/** Finalize a contribution. Refuses outside the seven days and over the word limit. */
export function createContribution(input: ContributionInput): Contribution {
  const status = statusOf(input.period, input.now)
  if (status !== 'open') throw new HebError('invalid', `period is ${status}`)
  const nonce = input.nonce ?? bytesToHex(crypto.getRandomValues(new Uint8Array(3)))
  const body: Omit<Contribution, 'id'> = {
    kind: 'contribution', period: input.period.id,
    day: dayOf(input.period, input.now), ts: Math.floor(input.now), nonce,
    author: normalizeText(input.author), form: input.form,
    text: normalizeText(input.text), targets: input.targets,
  }
  if (input.sources?.length) body.sources = input.sources
  if (input.corrects) body.corrects = input.corrects
  const tags = cleanTags(input.tags ?? [])
  if (tags.length) body.tags = tags
  return seal(body)
}

export const toSet = (...recs: (Period | Contribution)[]) => new Map(recs.map((r) => [r.id, r]))
