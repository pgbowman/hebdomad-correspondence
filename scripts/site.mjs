// The public static server for 7.hebdomad.io, reached only through the
// Cloudflare tunnel. Files only: no rewrites, no uploads.
// What people write stays after the # in their links and never arrives here,
// so the visit log can only ever say which page was opened, not what was read.
// Usage: node scripts/site.mjs [port]
import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { appendFile, mkdir, readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'

const root = resolve(import.meta.dirname, '..', 'dist')
const port = Number(process.argv[2] ?? 8651)
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}
const secure = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'cross-origin-opener-policy': 'same-origin',
}

// ---- visit log: one line per page opened (not per font or script) ----
// time, page, country (from Cloudflare), a visitor mark, where they came from, browser.
// The visitor mark is a hash of the address with a salt that is made fresh each
// day and never written down: it tells visits apart within one day and cannot
// be turned back into an address or followed across days. No raw addresses are kept.
const logFile = resolve(import.meta.dirname, '..', 'var', 'visits.log')
await mkdir(resolve(import.meta.dirname, '..', 'var'), { recursive: true })
let salt = { day: '', value: Buffer.alloc(0) }
const clean = (v, max) => String(v ?? '').replace(/[\t\r\n]/g, ' ').slice(0, max) || '-'
function logVisit(req, path) {
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  if (salt.day !== day) salt = { day, value: randomBytes(16) }
  const address = req.headers['cf-connecting-ip'] ?? req.socket.remoteAddress ?? ''
  const mark = createHash('sha256').update(salt.value).update(String(address)).digest('hex').slice(0, 8)
  const line = [now, clean(path, 80), clean(req.headers['cf-ipcountry'], 4), mark, clean(req.headers.referer, 200), clean(req.headers['user-agent'], 200)].join('\t')
  appendFile(logFile, line + '\n').catch(() => {})
}

createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...secure, allow: 'GET, HEAD' })
      return res.end()
    }
    let file = join(root, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)))
    if (file !== root && !file.startsWith(root + sep)) throw new Error('outside root')
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
    const body = await readFile(file)
    const hashed = file.startsWith(join(root, 'assets') + sep)
    const path = new URL(req.url, 'http://x').pathname
    res.writeHead(200, {
      ...secure,
      // Only the front page may be listed by search engines.
      ...(path === '/' || path === '/og.png' || path === '/robots.txt' ? {} : { 'x-robots-tag': 'noindex' }),
      'content-type': types[extname(file)] ?? 'application/octet-stream',
      // no-transform stops Cloudflare rewriting pages, which is how it would add its analytics script.
      'cache-control': hashed ? 'public, max-age=31536000, immutable, no-transform' : 'no-cache, no-transform',
    })
    res.end(req.method === 'HEAD' ? undefined : body)
    if (req.method === 'GET' && extname(file) === '.html') logVisit(req, new URL(req.url, 'http://x').pathname)
  } catch {
    res.writeHead(404, { ...secure, 'x-robots-tag': 'noindex', 'content-type': 'text/plain; charset=utf-8' })
    res.end('Not found')
  }
}).listen(port, '127.0.0.1', () => console.log(`serving dist at http://127.0.0.1:${port}`))
