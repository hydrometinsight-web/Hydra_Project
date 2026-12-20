import { NextRequest, NextResponse } from 'next/server'
import { promoteDueNews } from '@/lib/scheduling'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

// Scheduled publishing, called by Vercel Cron every 5 minutes (vercel.json, Pro plan).
// Makes scheduled articles go live on time even when nobody visits the site.
// Requires CRON_SECRET; only a Bearer-authenticated call is accepted.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const promoted = await promoteDueNews(true)
  return NextResponse.json({ promoted })
}
