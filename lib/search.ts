// Shared site search helpers.
// Queries are split into terms; every term must match at least one field (AND across terms,
// OR across fields). Markup words are dropped because article bodies are stored as HTML.

const MARKUP = [
  'strong', 'href', 'http', 'https', 'www', 'com', 'class', 'span', 'div', 'li', 'ul', 'ol', 'em', 'br',
  'nbsp', 'amp', 'quot', 'img', 'src', 'alt', 'target', 'blank', 'rel', 'noopener', 'noreferrer', 'style',
  'h2', 'h3', 'p', 'table', 'tr', 'td', 'th', 'tbody', 'thead', 'figure', 'figcaption', 'blockquote',
]
const STOPWORDS = ['the', 'and', 'or', 'of', 'in', 'on', 'for', 'to', 'a', 'an', 'at', 'by', 'with', 'is', 'from', 've', 'ile', 'bir']
const IGNORED = new Set([...MARKUP, ...STOPWORDS])

export const MAX_TERMS = 6

export function searchTerms(q: string | null | undefined): string[] {
  const raw = (q || '').toLowerCase().normalize('NFKC')
  const parts = raw.split(/[^a-z0-9\u00c0-\u024f\u0370-\u03ff\u0400-\u04ff'’-]+/).map((t) => t.replace(/^[-'’]+|[-'’]+$/g, ''))
  const seen = new Set<string>()
  for (const t of parts) {
    if (!t || IGNORED.has(t)) continue
    if (t.length < 2 && !/\d/.test(t)) continue
    seen.add(t)
    if (seen.size >= MAX_TERMS) break
  }
  return Array.from(seen)
}

type Mode = 'insensitive' | undefined

// Prisma where-clause: { AND: [ { OR: [field contains term ...] } ... ] }
export function textSearchWhere(q: string | null | undefined, fields: string[], mode: Mode = 'insensitive') {
  const terms = searchTerms(q)
  if (terms.length === 0) return null
  return {
    AND: terms.map((term) => ({
      OR: fields.map((f) => ({ [f]: mode ? { contains: term, mode } : { contains: term } })),
    })),
  }
}

export const stripHtml = (html: string | null | undefined) =>
  (html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()

const count = (hay: string, needle: string) => {
  if (!needle) return 0
  let n = 0
  let i = hay.indexOf(needle)
  while (i !== -1 && n < 20) {
    n++
    i = hay.indexOf(needle, i + needle.length)
  }
  return n
}

// Relevance: title hits weigh most, then summary, then body. Whole-phrase matches get a bonus.
export function scoreText(
  q: string,
  parts: { title?: string | null; summary?: string | null; body?: string | null }
): number {
  const terms = searchTerms(q)
  if (terms.length === 0) return 0
  const title = (parts.title || '').toLowerCase()
  const summary = stripHtml(parts.summary).toLowerCase()
  const body = stripHtml(parts.body).toLowerCase()
  let score = 0
  for (const t of terms) {
    const inTitle = count(title, t)
    const inSummary = count(summary, t)
    const inBody = count(body, t)
    if (inTitle + inSummary + inBody === 0) return 0 // body hit was only inside markup
    score += inTitle * 10 + inSummary * 4 + Math.min(inBody, 10)
  }
  const phrase = terms.join(' ')
  if (terms.length > 1) {
    if (title.includes(phrase)) score += 25
    else if (summary.includes(phrase)) score += 10
    else if (body.includes(phrase)) score += 5
  }
  return score
}

// Short excerpt around the first match, for result snippets.
export function snippet(q: string, text: string | null | undefined, len = 180): string {
  const plain = stripHtml(text)
  if (!plain) return ''
  const lower = plain.toLowerCase()
  const terms = searchTerms(q)
  let at = -1
  for (const t of terms) {
    const i = lower.indexOf(t)
    if (i !== -1 && (at === -1 || i < at)) at = i
  }
  if (at <= 60) return plain.length > len ? plain.slice(0, len).replace(/\s+\S*$/, '') + '…' : plain
  const start = plain.lastIndexOf(' ', at - 50) + 1
  const out = plain.slice(start, start + len).replace(/\s+\S*$/, '')
  return '…' + out + (start + len < plain.length ? '…' : '')
}
