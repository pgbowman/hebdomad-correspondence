// Formatting. Text travels as plain text with a few marks, never as HTML:
//   **bold**  *italic*  ~~struck~~  [words](https://address)
//   "> " quote lines, "- " list lines, "1. " numbered lines, blank line between blocks.
// The editor's HTML is converted to that on the way in (fromHtml), and the
// marks are turned into a small tree on the way out (parseBlocks) which the
// page renders element by element. No stored text is ever inserted as HTML.

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'b' | 'i' | 's'; c: Inline[] }
  | { t: 'a'; href: string; c: Inline[] }
export type Block = { t: 'p' | 'quote'; lines: Inline[][] } | { t: 'ul' | 'ol'; lines: Inline[][] }

const MARK = /\*\*(.+?)\*\*|\*(.+?)\*|~~(.+?)~~|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/

export function parseInline(text: string): Inline[] {
  const out: Inline[] = []
  let rest = text
  while (rest !== '') {
    const m = MARK.exec(rest)
    if (!m) break
    if (m.index > 0) out.push({ t: 'text', v: rest.slice(0, m.index) })
    if (m[1] !== undefined) out.push({ t: 'b', c: parseInline(m[1]) })
    else if (m[2] !== undefined) out.push({ t: 'i', c: parseInline(m[2]) })
    else if (m[3] !== undefined) out.push({ t: 's', c: parseInline(m[3]) })
    else out.push({ t: 'a', href: m[5] as string, c: parseInline(m[4] as string) })
    rest = rest.slice(m.index + m[0].length)
  }
  if (rest !== '') out.push({ t: 'text', v: rest })
  return out
}

export function parseBlocks(text: string): Block[] {
  return text.split(/\n{2,}/).filter((b) => b.trim() !== '').map((block): Block => {
    const lines = block.split('\n')
    const all = (re: RegExp) => lines.every((l) => re.test(l))
    const strip = (re: RegExp) => lines.map((l) => parseInline(l.replace(re, '')))
    if (all(/^> ?/)) return { t: 'quote', lines: strip(/^> ?/) }
    if (all(/^- /)) return { t: 'ul', lines: strip(/^- /) }
    if (all(/^\d+\. /)) return { t: 'ol', lines: strip(/^\d+\. /) }
    return { t: 'p', lines: lines.map(parseInline) }
  })
}

/** Plain words only, for snippets and labels. */
export function plain(text: string): string {
  const flat = (nodes: Inline[]): string => nodes.map((n) => (n.t === 'text' ? n.v : flat(n.c))).join('')
  return parseBlocks(text).map((b) => b.lines.map(flat).join(' ')).join(' ')
}

const MARKS: Record<string, 'b' | 'i' | 's'> = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', S: 's', DEL: 's', STRIKE: 's' }
const WRAP = { b: '**', i: '*', s: '~~' }

function inline(node: Node, active: Set<string>): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/\s+/g, ' ')
  if (!(node instanceof Element)) return ''
  if (node.tagName === 'BR') return '\n'
  const inner = (set: Set<string>) => [...node.childNodes].map((n) => inline(n, set)).join('')
  const mark = MARKS[node.tagName]
  if (mark && !active.has(mark)) {
    const body = inner(new Set([...active, mark]))
    const core = body.trim()
    if (core === '') return body
    return body.replace(core, WRAP[mark] + core + WRAP[mark])
  }
  if (node.tagName === 'A') {
    const href = node.getAttribute('href') ?? ''
    const body = inner(active)
    return /^https:\/\/[^)\s]+$/.test(href) && body.trim() !== '' && !body.includes(']') ? `[${body.trim()}](${href})` : body
  }
  return inner(active)
}

/**
 * The editor's HTML as blocks of marked plain text. With `flat`, every quote
 * line and list item is its own block, as an essay needs: each block there
 * is a paragraph readers can answer.
 */
export function fromHtml(html: string, flat = false): string[] {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const blocks: string[] = []
  const lines = (el: Element, prefix: (i: number) => string) => {
    const items = [...el.children].map((li, i) => prefix(i) + inline(li, new Set()).replace(/\n+/g, ' ').trim()).filter((l) => /\S/.test(l.replace(/^(> |- |\d+\. )/, '')))
    if (flat) blocks.push(...items)
    else if (items.length) blocks.push(items.join('\n'))
  }
  const walk = (parent: Element) => {
    for (const el of parent.children) {
      const tag = el.tagName
      if (tag === 'UL') lines(el, () => '- ')
      else if (tag === 'OL') lines(el, (i) => `${i + 1}. `)
      else if (tag === 'BLOCKQUOTE') {
        const inner = el.children.length ? [...el.children].map((c) => inline(c, new Set())) : [inline(el, new Set())]
        const quoted = inner.flatMap((t) => t.split('\n')).map((l) => l.trim()).filter(Boolean).map((l) => '> ' + l)
        if (flat) blocks.push(...quoted)
        else if (quoted.length) blocks.push(quoted.join('\n'))
      } else if (/^H[1-6]$/.test(tag)) {
        const t = inline(el, new Set(['b'])).trim()
        if (t) blocks.push(`**${t}**`)
      } else if (tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE') walk(el)
      else {
        const t = inline(el, new Set()).split('\n').map((l) => l.trim()).filter(Boolean)
        if (t.length) blocks.push(flat ? t.join(' ') : t.join('\n'))
      }
    }
  }
  walk(doc.body)
  return blocks
}
