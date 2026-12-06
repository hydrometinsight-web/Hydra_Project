import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminRequest } from '@/lib/adminAuth'
import { siteStatusFor } from '@/lib/approvals'

export const dynamic = 'force-dynamic'

// Approved sheet rows and where each one stands on the site
export async function GET(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const items = await prisma.approvalItem.findMany({ orderBy: { code: 'desc' }, take: 300 })
  const site = await siteStatusFor(items.map((i) => i.code))
  const last = await prisma.setting.findUnique({ where: { key: 'approvalLastSync' } })
  const rows = items.map((i) => {
    const s = site[i.code] as (typeof site)[string] | undefined
    const sheetSaysLive = /yayında|sitede var/i.test(i.sheetStatus || '')
    const state: 'live' | 'scheduled' | 'draft' | 'waiting' | 'not-approved' = s?.state || (sheetSaysLive ? 'live' : i.approved ? 'waiting' : 'not-approved')
    return { ...i, state, siteLink: s?.link || i.sheetLink || null, newsId: s?.newsId || null }
  })
  return NextResponse.json({
    lastSync: last?.value || null,
    counts: {
      waiting: rows.filter((r) => r.state === 'waiting').length,
      draft: rows.filter((r) => r.state === 'draft').length,
      scheduled: rows.filter((r) => r.state === 'scheduled').length,
      live: rows.filter((r) => r.state === 'live').length,
      notApproved: rows.filter((r) => r.state === 'not-approved').length,
    },
    rows,
  })
}
