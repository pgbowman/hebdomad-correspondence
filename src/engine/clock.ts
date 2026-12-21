// The seven-day clock. A period starts at local midnight on its start date
// in its named time zone and closes at the start of the eighth local date.
// Everything is calendar-date arithmetic, so daylight saving changes cannot
// shorten or lengthen the count of days.
import { HebError } from './errors.ts'

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/

export function isValidZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

/** Days since 1970-01-01 for a calendar date, or null if it is not a real date. */
export function dateToDays(date: string): number | null {
  const m = DATE.exec(date)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = Date.UTC(y, mo - 1, d)
  const back = new Date(t)
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null
  return Math.round(t / 86_400_000)
}

export function daysToDate(days: number): string {
  return new Date(days * 86_400_000).toISOString().slice(0, 10)
}

/** The calendar date in `zone` at the instant `ts` (seconds since the epoch). */
export function localDate(ts: number, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(ts * 1000))
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** Day number of `ts` within a period: 1 on the start date; below 1 or above 7 outside it. */
export function dayOf(period: { start: string; zone: string }, ts: number): number {
  const start = dateToDays(period.start)
  const here = dateToDays(localDate(ts, period.zone))
  if (start === null || here === null) throw new HebError('invalid', 'bad date')
  return here - start + 1
}

export type PeriodStatus = 'upcoming' | 'open' | 'closed'

export function statusOf(period: { start: string; zone: string }, ts: number): PeriodStatus {
  const day = dayOf(period, ts)
  return day < 1 ? 'upcoming' : day > 7 ? 'closed' : 'open'
}

/** The last open calendar date (Day 7). The period closes when the next date begins. */
export function lastDate(period: { start: string }): string {
  const start = dateToDays(period.start)
  if (start === null) throw new HebError('invalid', 'bad date')
  return daysToDate(start + 6)
}
