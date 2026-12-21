// Measured link lengths for the demonstration exchange. Run: npm run measure
import { deflateSync } from 'fflate'
import {
  countWords, decodeLink, DICTIONARY_V1, encodeLink, packBytes, toB64url, toSet, type RecordSet,
} from '../src/engine/index.ts'
import { buildDemo } from '../fixtures/demo.ts'

const d = buildDemo()
const SELF = 'https://hebdomad.io/h/#'
const PINNED = 'https://hebdomad.io/h/001/v1/#'

const jsonSize = (set: RecordSet) => toB64url(new TextEncoder().encode(JSON.stringify([...set.values()]))).length
const noDict = (set: RecordSet) => toB64url(deflateSync(packBytes(set), { level: 9 })).length + 3 + 6

const rows: [string, string, RecordSet][] = [
  ['Invitation: essay alone', SELF, toSet(d.period)],
  ['One reply, carrying the essay', SELF, toSet(d.period, d.distinction)],
  ['One reply alone (essay at a fixed address)', PINNED, toSet(d.distinction)],
  ['The second reply alone', PINNED, toSet(d.objection)],
  ['Reply to both, alone', PINNED, toSet(d.reply)],
  ['Three replies, essay at a fixed address', PINNED, toSet(d.distinction, d.objection, d.reply)],
  ['Whole exchange: essay and three replies', SELF, toSet(d.period, d.distinction, d.objection, d.reply)],
]

console.log(`Words: essay ${d.period.paragraphs.reduce((n, p) => n + countWords(p), 0)}, distinction ${countWords(d.distinction.text)}, objection ${countWords(d.objection.text)}, reply ${countWords(d.reply.text)}`)
console.log(`Word list: ${DICTIONARY_V1.length} bytes\n`)
console.log('| Link | Full URL | Plain JSON | No word list |')
console.log('|---|---:|---:|---:|')
for (const [label, origin, set] of rows) {
  const payload = encodeLink(set)
  if (decodeLink(origin + payload).records.size !== set.size) throw new Error('round trip failed')
  console.log(`| ${label} | ${(origin + payload).length} | ${origin.length + jsonSize(set)} | ${origin.length + noDict(set)} |`)
}
console.log('\nExample (one reply alone):\n' + PINNED + encodeLink(toSet(d.distinction)))
