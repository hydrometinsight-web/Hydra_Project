// Search and answer-engine helpers for articles: titles and descriptions of a useful length,
// a clean heading structure with anchors, and links from terms to the glossary.
import { TERMS } from './glossary'

const BRAND = ' | HydroMetInsight', TITLE = 62, DESC = 158
const ENT: Record<string, string> = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&rsquo;': '’', '&ndash;': '–', '&mdash;': '—' }
export const plain = (html: string) => html.replace(/<\/?(a|b|strong|em|i|u|span|sub|sup|mark|small|code)\b[^>]*>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, (e) => ENT[e.toLowerCase()] ?? ' ').replace(/\s+/g, ' ').trim()

/** The site name only follows the title when both fit; a long headline keeps its own words. */
export const metaTitle = (title: string): string | { absolute: string } => (title.length + BRAND.length > TITLE + 6 ? { absolute: title } : title)

/** At most about 158 characters, cut after a sentence when one ends late enough, else after a word. */
export function metaDescription(text: string | null | undefined, fallback: string): string {
  const t = plain(text || '') || fallback
  if (t.length <= DESC) return t
  const cut = t.slice(0, DESC), dot = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '))
  if (dot >= 90) return `${cut.slice(0, dot)}.`
  return `${cut.slice(0, DESC - 1).replace(/\s+\S*$/, '').replace(/[\s,;:(–-]+$/, '')}…`
}

export type Toc = { id: string; text: string }[]
const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'section'

/** Article HTML with one H1 on the page, an anchor on each heading, and up to `links` first mentions linked to the glossary. */
export function articleHtml(html: string, links = 4, title = ''): { html: string; toc: Toc } {
  const toc: Toc = [], used = new Set<string>()
  const h = html.replace(/<(\/?)h1\b/gi, '<$1h2').replace(/<h([23])\b([^>]*)>([\s\S]*?)<\/h\1>/gi, (all, l: string, attr: string, inner: string) => {
    const text = plain(inner); if (!text) return all
    const own = /\bid\s*=\s*["']([^"']+)["']/i.exec(attr)?.[1]
    let id = own ?? slug(text); if (!own) for (let n = 2; used.has(id); n++) id = `${slug(text)}-${n}`
    used.add(id); if (l === '2') toc.push({ id, text })
    return `<h${l}${own ? attr : `${attr} id="${id}"`}>${inner}</h${l}>`
  })
  return { html: links > 0 ? linkTerms(h, links, title) : h, toc }
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const WORDS = TERMS.flatMap((t) => (t.match ?? []).map((w) => ({ w, id: t.id }))).sort((a, b) => b.w.length - a.w.length)
const byWord = new Map(WORDS.map((x) => [x.w.toLowerCase(), x]))
const FIND = new RegExp(`(?<![\\w-])(${WORDS.map((x) => esc(x.w)).join('|')})(?![\\w-])`, 'gi')
/** Only text in paragraphs and list items; never inside a link, heading, table, figure, code or script. */
function linkTerms(html: string, max: number, title: string) {
  // The subject of the article explains itself
  const own = title.toLowerCase(), skip = new Set(WORDS.filter((x) => own.includes(x.w.toLowerCase())).map((x) => x.id))
  const done = new Set<string>(), closed = /^(a|h[1-6]|table|figure|figcaption|code|pre|script|style|svg|button|blockquote)$/i
  let depth = 0
  return html.split(/(<!--[\s\S]*?-->|<[^>]+>)/).map((part) => {
    if (part.startsWith('<')) { const m = /^<(\/?)([a-z][a-z0-9]*)/i.exec(part); if (m && closed.test(m[2]) && !/\/>$/.test(part)) depth = Math.max(0, depth + (m[1] ? -1 : 1)); return part }
    if (depth > 0 || done.size >= max || !part.trim()) return part
    return part.replace(FIND, (w) => {
      const x = byWord.get(w.toLowerCase())
      // Abbreviations only in their own spelling
      if (!x || skip.has(x.id) || done.has(x.id) || done.size >= max || (/^[A-Z]{2,}$/.test(x.w) && w !== x.w)) return w
      done.add(x.id); return `<a href="/glossary#${x.id}" class="glossary-link">${w}</a>`
    })
  }).join('')
}

/** Questions and answers under a heading "Frequently asked questions": h3 followed by text. */
export function faqOf(html: string): { q: string; a: string }[] {
  const at = /<h2[^>]*>[^<]*(frequently asked questions|FAQ)[^<]*<\/h2>/i.exec(html); if (!at) return []
  const rest = html.slice(at.index + at[0].length), end = rest.search(/<h2\b/i), part = end < 0 ? rest : rest.slice(0, end)
  return part.split(/<h3\b[^>]*>/i).slice(1).flatMap((x) => { const [q, a] = x.split(/<\/h3>/i), Q = plain(q ?? ''), A = plain(a ?? ''); return Q && A ? [{ q: Q, a: A }] : [] })
}
export const faqLd = (faq: { q: string; a: string }[]) => ({ '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })
