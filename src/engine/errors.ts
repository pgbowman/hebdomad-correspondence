export type HebErrorCode =
  | 'empty' | 'version' | 'damaged' | 'too-large' | 'invalid' | 'unrelated' | 'conflict'

const MESSAGES: Record<HebErrorCode, string> = {
  empty: 'There is no link here to open.',
  version: 'This link was made by a newer version of Hebdomad.',
  damaged: 'This link is incomplete. Ask the sender for it again.',
  'too-large': 'This link is too large to open safely. Ask for the file instead.',
  invalid: 'This link does not contain a valid Hebdomad document.',
  unrelated: 'These documents belong to different conversations and cannot be combined.',
  conflict: 'Two records share an ID but differ. Nothing was combined.',
}

export class HebError extends Error {
  readonly code: HebErrorCode
  readonly detail: string
  constructor(code: HebErrorCode, detail = '') {
    super(MESSAGES[code])
    this.name = 'HebError'
    this.code = code
    this.detail = detail
  }
}
