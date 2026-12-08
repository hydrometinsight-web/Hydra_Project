// Approval-sheet helpers: map sheet categories to site categories and describe each row's state on the site.
import crypto from 'crypto'
import { prisma } from '@/lib/prisma'
import { SITE_URL } from '@/lib/site'

export const SHEET_CATEGORY_TO_SLUG: Record<string, string> = {
  'Nikel / Kobalt': 'base-metals',
  'Nadir toprak': 'rare-earths',
  'Batarya geri dönüşümü': 'battery-recycling',
  'Politika / Piyasa': 'markets-policy',
  'Lityum': 'lithium',
  'Hidrometalurji': 'hydrometallurgy',
  'Solvent ekstraksiyonu': 'solvent-extraction',
}

export function hashToken(t: string) {
  return crypto.createHash('sha256').update(t).digest('hex')
}

export async function checkSyncToken(header: string | null) {
  if (!header?.startsWith('Bearer ')) return false
  const row = await prisma.setting.findUnique({ where: { key: 'approvalSyncTokenHash' } })
  if (!row) return false
  const a = Buffer.from(row.value)
  const b = Buffer.from(hashToken(header.slice(7).trim()))
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

function fmt(d: Date) {
  // Sheet is read in Madrid
  const s = d.toLocaleString('en-GB', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  return s.replace(',', '').replace('/', '.')
}

/** What the site knows about each sheet code: status text in Turkish (as the sheet uses) and the article link. */
export async function siteStatusFor(codes: string[]) {
  const news = await prisma.news.findMany({
    where: { sourceCode: { in: codes } },
    select: { id: true, sourceCode: true, slug: true, published: true, publishAt: true },
  })
  const out: Record<string, { status: string; link: string | null; state: 'live' | 'scheduled' | 'draft'; newsId: string }> = {}
  for (const n of news) {
    if (!n.sourceCode) continue
    const link = `${SITE_URL}/haber/${n.slug}`
    if (n.published) out[n.sourceCode] = { status: 'Yayında', link, state: 'live', newsId: n.id }
    else if (n.publishAt) out[n.sourceCode] = { status: `Planlı ${fmt(n.publishAt)}`, link, state: 'scheduled', newsId: n.id }
    else out[n.sourceCode] = { status: 'Taslak (sitede)', link: null, state: 'draft', newsId: n.id }
  }
  return out
}

/** Links articles to sheet rows when the sheet already holds the article's URL. */
export async function backfillSourceCodes(rows: { code: string; link?: string | null }[]) {
  const ops = rows.flatMap((r) => {
    const m = r.link?.match(/hydrometinsight\.com\/haber\/([a-z0-9-]+)/)
    return m ? [prisma.news.updateMany({ where: { slug: m[1], sourceCode: null }, data: { sourceCode: r.code } })] : []
  })
  if (ops.length) await prisma.$transaction(ops)
}

/** Approved sheet rows that are not on the site yet (no linked article and the sheet does not say live). */
export async function approvalQueueCount() {
  const approved = await prisma.approvalItem.findMany({ where: { approved: true }, select: { code: true, sheetStatus: true } })
  const linked = new Set(
    (await prisma.news.findMany({ where: { sourceCode: { in: approved.map((a: { code: string }) => a.code) } }, select: { sourceCode: true } })).map(
      (x: { sourceCode: string | null }) => x.sourceCode
    )
  )
  return approved.filter((a: { code: string; sheetStatus: string | null }) => !linked.has(a.code) && !/yayında|sitede var/i.test(a.sheetStatus || '')).length
}
