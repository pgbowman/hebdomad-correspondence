// A summary of the visit log. Usage: npm run visits [-- days]
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const days = Number(process.argv[2] ?? 14)
const text = await readFile(resolve(import.meta.dirname, '..', 'var', 'visits.log'), 'utf8').catch(() => '')
const rows = text.split('\n').filter(Boolean).map((l) => l.split('\t'))
const robot = /bot|crawl|spider|preview|curl|site-check|Headless|python|monitor/i
const byDay = new Map()
for (const [time, page, country, mark, , agent] of rows) {
  const day = time.slice(0, 10)
  const d = byDay.get(day) ?? { pages: 0, people: new Set(), robots: 0, by: {}, countries: {} }
  if (robot.test(agent ?? '')) d.robots++
  else {
    d.pages++
    d.people.add(mark)
    d.by[page] = (d.by[page] ?? 0) + 1
    d.countries[country] = (d.countries[country] ?? 0) + 1
  }
  byDay.set(day, d)
}
const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ') || '-'
if (byDay.size === 0) console.log('No visits logged yet.')
for (const [day, d] of [...byDay].slice(-days)) {
  console.log(`${day}  ${d.people.size} visitors, ${d.pages} pages opened, ${d.robots} robot requests`)
  console.log(`            pages: ${top(d.by)}`)
  console.log(`            countries: ${top(d.countries)}`)
}
