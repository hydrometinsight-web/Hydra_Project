import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { runBackup } from '@/lib/backup'
import { submitRecent } from '@/lib/indexnow'
import { promoteDueNews } from '@/lib/scheduling'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Daily housekeeping, called by Vercel Cron (vercel.json).
// Requires CRON_SECRET; only a Bearer-authenticated call is accepted.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const out: Record<string, unknown> = {}
  out.promoted = await promoteDueNews(true)
  try {
    out.backup = await runBackup({ minHours: 20, reason: 'daily' })
  } catch (error) {
    console.error('[cron] backup failed:', error)
    out.backup = { error: 'failed' }
  }
  // Clear expired login-lockout rows
  out.lockoutsCleared = (
    await prisma.loginAttempt.deleteMany({ where: { firstAt: { lt: new Date(Date.now() - 24 * 3600_000) } } })
  ).count
  out.indexed = await submitRecent(26)
  return NextResponse.json(out)
}
