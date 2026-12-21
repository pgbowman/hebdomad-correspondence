// Checks the built-in word list on prose it was not written for:
// passages of J. S. Mill, On Liberty (1859, public domain). Usage: tsx scripts/independent.ts <file>
import { readFileSync } from 'node:fs'
import { deflateSync } from 'fflate'
import { countWords, createContribution, createPeriod, encodeLink, packBytes, toB64url, toSet, type RecordSet } from '../src/engine/index.ts'

const raw = readFileSync(process.argv[2] as string, 'utf8').replace(/\r/g, '')
const body = raw.slice(raw.indexOf('CHAPTER II'), raw.indexOf('CHAPTER III', raw.indexOf('CHAPTER II') + 2000))
const paras = body.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').replace(/[_\[\]]/g, '').trim()).filter((p) => countWords(p) > 150)
const take = (text: string, n: number) => text.split(' ').slice(0, n).join(' ')
const noDict = (set: RecordSet) => toB64url(deflateSync(packBytes(set), { level: 9 })).length + 9
let withList = 0, without = 0
const out: string[] = []
for (let i = 0; i + 1 < paras.length && i < 12; i += 2) {
  const essayWords = take(paras[i] as string, 300).split(' ')
  const essay = [0, 1, 2, 3, 4].map((k) => essayWords.slice(k * 60, k * 60 + 60).join(' ')).join('\n\n')
  const period = createPeriod({ question: 'What does this passage claim?', essay, convenor: 'Test', start: '2026-12-21', zone: 'UTC' })
  const reply = createContribution({
    period, author: 'Reader', form: 'objection', text: take(paras[i + 1] as string, 95), nonce: '000000',
    targets: [{ type: 'paragraph', period: period.id, index: 2 }], now: Date.parse('2026-12-22T12:00:00Z') / 1000,
  })
  const a = encodeLink(toSet(period)).length, b = encodeLink(toSet(reply)).length
  const a0 = noDict(toSet(period)), b0 = noDict(toSet(reply))
  withList += a + b; without += a0 + b0
  out.push(`essay ${a} (no list ${a0}) · reply ${b} (no list ${b0})`)
}
console.log(`${paras.length} long paragraphs found; ${out.length} trials`)
console.log(out.join('\n'))
console.log(`saving from the word list: ${(100 * (1 - withList / without)).toFixed(1)}%`)
