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

// Abbreviations engineers type, with the words articles often use instead
const SAME_AS: Record<string, string[]> = {
  sx: ['solvent extraction'], ix: ['ion exchange'], ew: ['electrowinning'], ree: ['rare earth', 'rare-earth'], ndpr: ['neodymium'],
  mhp: ['mixed hydroxide'], hpal: ['high-pressure acid leach', 'high pressure acid leach'], dle: ['direct lithium extraction'],
  ccd: ['counter-current decantation', 'countercurrent decantation'], pls: ['pregnant leach'], lfp: ['iron phosphate'],
}
const forms = (term: string) => [term, ...(SAME_AS[term] ?? [])]

export function searchTerms(q: string | null | undefined): string[] {
  const raw = (q || '').toLowerCase().normalize('NFKC')
  const parts = raw.split(/[^a-z0-9\u00c0-\u024f\u0370-\u03ff\u0400-\u04ff'’]+/).map((t) => t.replace(/^['’]+|['’]+$/g, ''))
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
      OR: forms(term).flatMap((t) => fields.map((f) => ({ [f]: mode ? { contains: t, mode } : { contains: t } }))),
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

const LETTER = /[a-z0-9\u00c0-\u024f]/
/** Position of a term from i on. Up to three letters only count as a whole word (pH is not in "phosphate"), longer ones anywhere. */
function find(hay: string, needle: string, i = 0): number {
  let at = hay.indexOf(needle, i)
  if (needle.length > 3) return at
  while (at !== -1 && (LETTER.test(hay[at - 1] ?? ' ') || LETTER.test((hay[at + needle.length] === 's' ? hay[at + needle.length + 1] : hay[at + needle.length]) ?? ' '))) at = hay.indexOf(needle, at + 1)
  return at
}

const count = (hay: string, needle: string) => {
  if (!needle) return 0
  let n = 0
  let i = find(hay, needle)
  while (i !== -1 && n < 20) {
    n++
    i = find(hay, needle, i + needle.length)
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
  const flat = (t: string) => t.toLowerCase().replace(/[-‐‑–]/g, ' ')
  const title = flat(parts.title || '')
  const summary = flat(stripHtml(parts.summary))
  const body = flat(stripHtml(parts.body))
  let score = 0
  for (const t of terms) {
    const inTitle = Math.max(...forms(t).map((f) => count(title, f)))
    const inSummary = Math.max(...forms(t).map((f) => count(summary, f)))
    const inBody = Math.max(...forms(t).map((f) => count(body, f)))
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
  const terms = searchTerms(q).flatMap(forms)
  let at = -1
  for (const t of terms) {
    const i = find(lower, t)
    if (i !== -1 && (at === -1 || i < at)) at = i
  }
  if (at <= 60) return plain.length > len ? plain.slice(0, len).replace(/\s+\S*$/, '') + '…' : plain
  const start = plain.lastIndexOf(' ', at - 50) + 1
  const out = plain.slice(start, start + len).replace(/\s+\S*$/, '')
  return '…' + out + (start + len < plain.length ? '…' : '')
}

/** Up to 6 extra points for a recent article, fading over four months, so equal matches show the newest first. */
export const freshness = (date: Date, now = Date.now()) => Math.max(0, 6 * (1 - (now - date.getTime()) / (120 * 86_400_000)))

// Letters to add, drop, change or swap to get from one word to the other; stops counting above the limit
function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let prev2: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1)
      row.push(d)
    }
    prev2 = prev
    prev = row
  }
  return prev[b.length]
}

/** The query with misspelt words replaced by the closest word used on the site, or null when there is nothing to correct. */
export function correctQuery(q: string, siteText: string[]): string | null {
  const seen = new Map<string, number>()
  for (const text of siteText) for (const w of text.toLowerCase().split(/[^a-z0-9\u00c0-\u024f]+/)) if (w.length >= 4 && !/\d/.test(w)) seen.set(w, (seen.get(w) || 0) + 1)
  let changed = false
  const fixed = searchTerms(q).map((term) => {
    if (term.length < 4 || /\d/.test(term) || SAME_AS[term] || seen.has(term)) return term
    const limit = term.length >= 8 ? 2 : 1
    let best = term, bestScore = Infinity
    seen.forEach((n, w) => {
      const d = distance(term, w, limit)
      if (d > limit) return
      const score = d - Math.min(n, 50) / 100
      if (score < bestScore) { best = w; bestScore = score }
    })
    if (best !== term) changed = true
    return best
  })
  return changed ? fixed.join(' ') : null
}
