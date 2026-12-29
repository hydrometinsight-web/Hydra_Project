// IndexNow tells Bing, Yandex and others about new pages at once; ChatGPT and Copilot search draw on Bing.
// The key is public by design: it only proves that the sender controls the site (public/<key>.txt).
import { prisma } from '@/lib/prisma'
import { SITE_URL } from '@/lib/site'

const KEY = '631151cef57b52b7fa031f17794a2463'
/** Sends the pages that changed in the last hours. Never throws; returns how many were sent. */
export async function submitRecent(hours: number): Promise<number> {
  if (process.env.VERCEL_ENV !== 'production') return 0
  try {
    const where = { published: true, updatedAt: { gte: new Date(Date.now() - hours * 3600_000) } }, select = { slug: true }, take = 200
    const [news, tech] = await Promise.all([prisma.news.findMany({ where, select, take }), prisma.techInsight.findMany({ where, select, take })])
    const urlList = [...news.map((n: { slug: string }) => `${SITE_URL}/haber/${n.slug}`), ...tech.map((t: { slug: string }) => `${SITE_URL}/techinsight/${t.slug}`)]
    if (!urlList.length) return 0
    const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(SITE_URL).host, key: KEY, keyLocation: `${SITE_URL}/${KEY}.txt`, urlList }), signal: AbortSignal.timeout(8000) })
    return r.ok ? urlList.length : 0
  } catch (error) {
    console.error('[indexnow] failed:', error)
    return 0
  }
}
