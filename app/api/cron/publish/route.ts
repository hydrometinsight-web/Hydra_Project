import { NextResponse } from 'next/server'
import { promoteDueNews } from '@/lib/scheduling'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

// Scheduled publishing, called by Vercel Cron every 5 minutes (vercel.json, Pro plan).
// Makes scheduled articles go live on time even when nobody visits the site.
// No secret needed: it only publishes articles whose publishAt has already passed,
// exactly what any page visit already does, and it is throttled to once a minute.
export async function GET() {
  const promoted = await promoteDueNews()
  return NextResponse.json({ ok: true, promoted })
}
