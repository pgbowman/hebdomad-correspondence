// Word counting. One rule everywhere: normalize to NFC, split with the
// Unicode word segmenter, and count the segments it marks as word-like.
// Punctuation, spaces and emoji alone are not words. "don't" is one word,
// "well-formed" is two, and a run of CJK text is counted by dictionary words.
const segmenter = new Intl.Segmenter('en', { granularity: 'word' })

export function normalizeText(text: string): string {
  return text.normalize('NFC').replace(/\r\n?/g, '\n').trim()
}

// The address inside a link, written [words](https://…), is not counted.
const LINK_TARGET = /\]\(https:\/\/[^)\s]*\)/g

export function countWords(text: string): number {
  let n = 0
  for (const s of segmenter.segment(text.normalize('NFC').replace(LINK_TARGET, ']'))) if (s.isWordLike) n++
  return n
}
