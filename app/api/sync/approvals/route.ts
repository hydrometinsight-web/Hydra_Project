import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkSyncToken, siteStatusFor, backfillSourceCodes } from '@/lib/approvals'
import { rateLimit, getClientIdentifier } from '@/lib/rateLimit'

export const dynamic = 'force-dynamic'

type Row = {
  code: string
  date?: string
  title: string
  source?: string
  summary?: string
  category?: string
  importance?: string | number
  approval?: string
  status?: string
  link?: string
  note?: string
}

const clip = (v: unknown, n: number) => (v == null || v === '' ? null : String(v).slice(0, n))

// Called by the Apps Script in the approval sheet. Stores the rows and answers with the site's state for each.
export async function POST(request: NextRequest) {
  const limit = rateLimit(`sync:${getClientIdentifier(request)}`, { windowMs: 60_000, maxRequests: 20 })
  if (!limit.allowed) return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  if (!(await checkSyncToken(request.headers.get('authorization')))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const body = (await request.json().catch(() => ({}))) as { rows?: Row[] }
  const rows = (body.rows || []).filter((r) => r && /^H-\d{8}-\d{2}$/.test(String(r.code || '')) && r.title).slice(0, 2000)

  // One transaction instead of one round trip per row: the sheet's request must finish well
  // inside Apps Script's 60-second fetch limit.
  const now = new Date()
  await prisma.$transaction(
    rows.map((r) => {
      const data = {
        date: clip(r.date, 20),
        title: String(r.title).slice(0, 500),
        sourceUrl: clip(r.source, 1000),
        summary: clip(r.summary, 4000),
        category: clip(r.category, 80),
        importance: r.importance ? Number(r.importance) || null : null,
        approved: String(r.approval || '').trim().toLowerCase() === 'evet',
        sheetStatus: clip(r.status, 200),
        sheetLink: clip(r.link, 1000),
        note: clip(r.note, 4000),
        syncedAt: now,
      }
      return prisma.approvalItem.upsert({ where: { code: r.code }, create: { code: r.code, ...data }, update: data })
    })
  )
  await backfillSourceCodes(rows.map((r) => ({ code: r.code, link: r.link })))
  await prisma.setting.upsert({
    where: { key: 'approvalLastSync' },
    create: { key: 'approvalLastSync', value: new Date().toISOString() },
    update: { value: new Date().toISOString() },
  })
  const statuses = await siteStatusFor(rows.map((r) => r.code))
  return NextResponse.json({ received: rows.length, statuses })
}
