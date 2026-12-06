import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminRequest } from '@/lib/adminAuth'

export const dynamic = 'force-dynamic'
const DAY = 86400_000

// Published (last 14 days), scheduled and event items for the calendar
export async function GET(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const now = Date.now()
  const from = new Date(now - 14 * DAY)
  const to = new Date(now + 60 * DAY)
  const [published, scheduled, events] = await Promise.all([
    prisma.news.findMany({ where: { published: true, createdAt: { gte: from } }, select: { id: true, title: true, slug: true, createdAt: true } }),
    prisma.news.findMany({ where: { published: false, publishAt: { not: null, lte: to } }, select: { id: true, title: true, publishAt: true } }),
    prisma.event.findMany({ where: { startDate: { gte: from, lte: to } }, select: { id: true, title: true, startDate: true, endDate: true, location: true } }),
  ])
  const items = [
    ...published.map((n) => ({ kind: 'published', id: n.id, title: n.title, at: n.createdAt.toISOString(), href: `/haber/${n.slug}` })),
    ...scheduled.map((n) => ({ kind: 'scheduled', id: n.id, title: n.title, at: n.publishAt!.toISOString() })),
    ...events.map((e) => ({ kind: 'event', id: e.id, title: e.title, at: e.startDate.toISOString(), place: e.location })),
  ].sort((a, b) => a.at.localeCompare(b.at))
  return NextResponse.json({ items })
}
