// Lexxy can upload files through Rails. Hebdomad has no uploads, so this stands in for that library.
export class DirectUpload {
  create(done: (error: Error) => void) { done(new Error('Uploads are not available.')) }
}
