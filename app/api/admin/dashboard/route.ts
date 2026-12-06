import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminRequest } from '@/lib/adminAuth'
import { listBackups } from '@/lib/backup'
import { approvalQueueCount } from '@/lib/approvals'

export const dynamic = 'force-dynamic'

const n = (v: unknown) => Number(v ?? 0)
const DAY = 86400_000

function bucketReferrer(host: string | null): string {
  if (!host) return 'Direct'
  const h = host.toLowerCase()
  if (/google\./.test(h)) return 'Google'
  if (/bing\.|duckduckgo|yahoo\.|ecosia|yandex/.test(h)) return 'Other search'
  if (/linkedin|lnkd\.in/.test(h)) return 'LinkedIn'
  if (/(^|\.)t\.co$|twitter|x\.com|facebook|instagram|reddit|youtube/.test(h)) return 'Other social'
  return 'Other sites'
}

// Everything the dashboard shows, measured, in one call.
export async function GET(request: NextRequest) {
  const admin = await verifyAdminRequest(request)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const today = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z')
  const end = new Date(today.getTime() + DAY)
  const from = new Date(end.getTime() - 7 * DAY)
  const prevFrom = new Date(from.getTime() - 7 * DAY)
  const now = new Date()

  const [daily, prevVisitors, topPages, refRows, user, subscribers, subscribersNew, waitlist, waitlistNew, scheduled, events, recent, lastSync, approvalsWaiting] =
    await Promise.all([
      prisma.$queryRaw<{ day: string; views: bigint; visitors: bigint }[]>`
        SELECT to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') AS day, COUNT(*) AS views, COUNT(DISTINCT "visitorHash") AS visitors
        FROM "PageView" WHERE "createdAt" >= ${from} AND "createdAt" < ${end} GROUP BY 1 ORDER BY 1`,
      prisma.$queryRaw<{ visitors: bigint }[]>`
        SELECT COALESCE(SUM(v), 0) AS visitors FROM (
          SELECT COUNT(DISTINCT "visitorHash") AS v FROM "PageView"
          WHERE "createdAt" >= ${prevFrom} AND "createdAt" < ${from} GROUP BY date_trunc('day', "createdAt")) t`,
      prisma.$queryRaw<{ key: string; views: bigint }[]>`
        SELECT "path" AS key, COUNT(*) AS views FROM "PageView"
        WHERE "createdAt" >= ${from} AND "createdAt" < ${end} GROUP BY 1 ORDER BY 2 DESC LIMIT 5`,
      prisma.$queryRaw<{ key: string | null; views: bigint }[]>`
        SELECT "referrer" AS key, COUNT(*) AS views FROM "PageView"
        WHERE "createdAt" >= ${from} AND "createdAt" < ${end} GROUP BY 1`,
      prisma.user.findUnique({ where: { id: admin.userId }, select: { name: true, email: true, totpEnabled: true } }),
      prisma.newsletter.count({ where: { active: true, confirmed: true } }),
      prisma.newsletter.count({ where: { active: true, confirmed: true, createdAt: { gte: from } } }),
      prisma.waitlist.count({ where: { product: 'hydrocore' } }),
      prisma.waitlist.count({ where: { product: 'hydrocore', createdAt: { gte: from } } }),
      prisma.news.findMany({
        where: { published: false, publishAt: { gt: now } },
        orderBy: { publishAt: 'asc' },
        take: 8,
        select: { id: true, title: true, publishAt: true },
      }),
      prisma.event.findMany({
        where: { published: true, startDate: { gte: today, lt: new Date(today.getTime() + 45 * DAY) } },
        orderBy: { startDate: 'asc' },
        take: 4,
        select: { id: true, title: true, startDate: true, location: true },
      }),
      prisma.news.findMany({
        orderBy: { updatedAt: 'desc' },
        take: 6,
        select: { id: true, title: true, slug: true, published: true, publishAt: true, createdAt: true, category: { select: { name: true } } },
      }),
      prisma.setting.findUnique({ where: { key: 'approvalLastSync' } }),
      prisma.approvalItem.count({ where: { approved: true } }),
    ])

  // Views per recent article over the last 30 days
  const paths = recent.map((r) => `/haber/${r.slug}`)
  const viewRows = paths.length
    ? await prisma.pageView.groupBy({
        by: ['path'],
        where: { path: { in: paths }, createdAt: { gte: new Date(end.getTime() - 30 * DAY) } },
        _count: { _all: true },
      })
    : []
  const viewsByPath = new Map(viewRows.map((r: { path: string; _count: { _all: number } }) => [r.path, r._count._all]))

  // Series with zero days filled
  type DayRow = { day: string; views: unknown; visitors: unknown }
  const dmap = new Map<string, DayRow>((daily as DayRow[]).map((d) => [d.day, d]))
  const series = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(from.getTime() + i * DAY).toISOString().slice(0, 10)
    const r = dmap.get(day)
    return { day, views: n(r?.views), visitors: n(r?.visitors) }
  })
  const visitors = series.reduce((a, d) => a + d.visitors, 0)
  const views = series.reduce((a, d) => a + d.views, 0)

  const sources = new Map<string, number>()
  for (const r of refRows) sources.set(bucketReferrer(r.key), (sources.get(bucketReferrer(r.key)) || 0) + n(r.views))
  const totalRef = Array.from(sources.values()).reduce((a, b) => a + b, 0) || 1

  const queue = await approvalQueueCount()

  let lastBackup: string | null = null
  try {
    lastBackup = (await listBackups())[0]?.uploadedAt || null
  } catch {
    lastBackup = null
  }

  return NextResponse.json({
    user: { name: user?.name || 'Admin', twoFactor: !!user?.totpEnabled },
    kpis: {
      visitors,
      visitorsPrev: n(prevVisitors[0]?.visitors),
      views,
      series,
      subscribers,
      subscribersNew,
      waitlist,
      waitlistNew,
      approvalQueue: queue,
      approvalsTotal: approvalsWaiting,
    },
    recent: recent.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category?.name || null,
      date: (r.published ? r.createdAt : r.publishAt || r.createdAt).toISOString(),
      status: r.published ? 'live' : r.publishAt ? 'scheduled' : 'draft',
      views: r.published ? viewsByPath.get(`/haber/${r.slug}`) || 0 : null,
    })),
    comingUp: [
      ...scheduled.map((s) => ({ kind: 'article', id: s.id, title: s.title, at: s.publishAt!.toISOString() })),
      ...events.map((e) => ({ kind: 'event', id: e.id, title: e.title, at: e.startDate.toISOString(), place: e.location })),
    ].sort((a, b) => a.at.localeCompare(b.at)).slice(0, 6),
    topPages: topPages.map((p) => ({ path: p.key, views: n(p.views) })),
    sources: Array.from(sources.entries())
      .map(([name, v]) => ({ name, share: Math.round((v / totalRef) * 100) }))
      .sort((a, b) => b.share - a.share),
    health: {
      twoFactor: !!user?.totpEnabled,
      lastBackup,
      approvalLastSync: lastSync?.value || null,
      scheduledCount: scheduled.length,
    },
  })
}
