// Every limit the engine enforces on untrusted input, in one place.
export const LIMITS = {
  linkPayloadChars: 64_000, // characters after the "H1." tag
  inflatedBytes: 512 * 1024,
  inflateSliceBytes: 1024, // input is fed in slices so the size cap is checked often
  records: 500,
  essayWords: 360,
  paragraphs: 24,
  paragraphChars: 4_000,
  questionChars: 400,
  titleChars: 120,
  nameChars: 60,
  zoneChars: 64,
  urlChars: 500,
  sources: 8,
  targets: 12,
  tags: 4,
  tagChars: 24,
  parents: 8,
  generation: 10_000,
  readSlack: 1.1, // word limits are exact when writing, 10% looser when reading
  charsPerWord: 40, // a text may not exceed its word limit times this
  extraBytes: 2_048, // unknown extra fields kept for forward compatibility
} as const

export type Form =
  | 'question' | 'annotation' | 'distinction' | 'evidence'
  | 'objection' | 'extension' | 'reply' | 'synthesis' | 'response'

// Order is part of the format: the position is the code stored in a link.
export const FORMS: readonly Form[] = [
  'question', 'annotation', 'distinction', 'evidence',
  'objection', 'extension', 'reply', 'synthesis',
  'response', // no kind chosen: the default
]

export const WORD_LIMITS: Record<Form, number> = {
  // One flat ceiling, the same as the essay's, whatever kind is chosen.
  question: 360, annotation: 360, distinction: 360, evidence: 360,
  objection: 360, extension: 360, reply: 360, synthesis: 360, response: 360,
}
