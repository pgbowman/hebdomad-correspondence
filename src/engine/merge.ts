// Combining. A document is a set of records keyed by ID, and combining is
// set union. Union does not care about order or grouping and repeating it
// changes nothing, so A+B = B+A, (A+B)+C = A+(B+C) and A+A = A hold by
// construction. Nothing here chooses a winner, an owner or a master copy.
import { HebError } from './errors.ts'
import { dayOf } from './clock.ts'
import { canonicalBytes, type Contribution, type Id, type Period, type Rec, type RecordSet } from './records.ts'

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i])

/** Plain union, always returned in ID order. Throws only on a true ID clash. */
export function union(...sets: RecordSet[]): Map<Id, Rec> {
  const all = new Map<Id, Rec>()
  for (const set of sets)
    for (const [id, rec] of set) {
      const have = all.get(id)
      if (have && !sameBytes(canonicalBytes(have), canonicalBytes(rec))) throw new HebError('conflict', id)
      if (!have) all.set(id, rec)
    }
  return new Map([...all].sort(([a], [b]) => cmp(a, b)))
}

export const rootOf = (p: Period): Id => p.root ?? p.id

export type IssueCode =
  | 'missing-period' | 'missing-parent' | 'missing-target' | 'missing-corrected' | 'missing-opening'
  | 'generation' | 'parent-root' | 'day' | 'paragraph' | 'foreign-target'

export interface Issue {
  code: IssueCode
  record: Id
  /** The record that is absent or disagrees, when there is one. */
  other?: Id
}

export interface Report {
  /** Conversations present, by root ID. More than one means unrelated documents. */
  roots: Id[]
  /** Records that are referred to but not included, in ID order. */
  missing: Id[]
  issues: Issue[]
  periods: number
  contributions: number
}

/** Read-only health check of a set: what is absent and what does not add up. */
export function inspect(set: RecordSet): Report {
  const issues: Issue[] = []
  const missing = new Set<Id>()
  const roots = new Set<Id>()
  const period = (id: Id) => {
    const r = set.get(id)
    return r?.kind === 'period' ? r : undefined
  }
  const contribution = (id: Id) => {
    const r = set.get(id)
    return r?.kind === 'contribution' ? r : undefined
  }
  const absent = (code: IssueCode, record: Id, other: Id) => {
    missing.add(other)
    issues.push({ code, record, other })
  }
  let periods = 0
  let contributions = 0

  for (const rec of set.values()) {
    if (rec.kind === 'period') {
      periods++
      roots.add(rootOf(rec))
      const parents = rec.parents.map((id) => period(id) ?? (absent('missing-parent', rec.id, id), undefined))
      const known = parents.filter((p): p is Period => p !== undefined)
      for (const p of known) if (rootOf(p) !== rootOf(rec)) issues.push({ code: 'parent-root', record: rec.id, other: p.id })
      if (known.length === rec.parents.length && known.length > 0) {
        const expected = 1 + Math.max(...known.map((p) => p.generation))
        if (rec.generation !== expected) issues.push({ code: 'generation', record: rec.id })
      }
      for (const id of rec.opening ?? []) if (!contribution(id)) absent('missing-opening', rec.id, id)
      continue
    }
    contributions++
    const home = period(rec.period)
    if (!home) absent('missing-period', rec.id, rec.period)
    else if (dayOf(home, rec.ts) !== rec.day) issues.push({ code: 'day', record: rec.id })
    const homeRoot = home ? rootOf(home) : undefined
    for (const t of rec.targets) {
      if (t.type === 'contribution') {
        const c = contribution(t.id)
        if (!c) absent('missing-target', rec.id, t.id)
        else {
          const p = period(c.period)
          if (p && homeRoot && rootOf(p) !== homeRoot) issues.push({ code: 'foreign-target', record: rec.id, other: t.id })
        }
        continue
      }
      const p = period(t.period)
      if (!p) absent('missing-target', rec.id, t.period)
      else {
        if (homeRoot && rootOf(p) !== homeRoot) issues.push({ code: 'foreign-target', record: rec.id, other: p.id })
        if (t.type === 'paragraph' && t.index >= p.paragraphs.length) issues.push({ code: 'paragraph', record: rec.id, other: p.id })
      }
    }
    if (rec.corrects && !contribution(rec.corrects)) absent('missing-corrected', rec.id, rec.corrects)
  }
  const order = (a: Issue, b: Issue) => cmp(a.record, b.record) || cmp(a.code, b.code) || cmp(a.other ?? '', b.other ?? '')
  return {
    roots: [...roots].sort(cmp),
    missing: [...missing].sort(cmp),
    issues: issues.sort(order),
    periods, contributions,
  }
}

export interface Combined {
  records: Map<Id, Rec>
  /** IDs in the result that the first input did not have. */
  added: Id[]
  /** IDs that arrived more than once across the inputs. */
  duplicates: Id[]
  report: Report
}

/**
 * Combine documents for reading. Refuses, without changing anything, when the
 * inputs belong to different conversations. Never drops a record silently:
 * whatever is absent or inconsistent is listed in the report.
 */
export function combine(first: RecordSet, ...rest: RecordSet[]): Combined {
  const records = union(first, ...rest)
  const report = inspect(records)
  if (report.roots.length > 1) throw new HebError('unrelated', report.roots.join(' '))
  const counts = new Map<Id, number>()
  for (const set of [first, ...rest]) for (const id of set.keys()) counts.set(id, (counts.get(id) ?? 0) + 1)
  return {
    records,
    added: [...records.keys()].filter((id) => !first.has(id)),
    duplicates: [...counts].filter(([, n]) => n > 1).map(([id]) => id).sort(cmp),
    report,
  }
}

export const periodsOf = (set: RecordSet): Period[] =>
  [...set.values()].filter((r): r is Period => r.kind === 'period')
export const contributionsOf = (set: RecordSet): Contribution[] =>
  [...set.values()].filter((r): r is Contribution => r.kind === 'contribution')
