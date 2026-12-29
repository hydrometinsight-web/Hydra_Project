import { refreshHome } from '@/lib/refreshHome'
import { NextRequest, NextResponse } from 'next/server'
import { promoteDueNews } from '@/lib/scheduling'
import { submitRecent } from '@/lib/indexnow'
import { sendDueCampaigns } from '@/lib/newsletterSend'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Called by Vercel Cron every 5 minutes (vercel.json).
// 1. Scheduled articles go live on time. No secret needed: it only publishes articles whose
//    publishAt has passed, exactly what any page visit already does.
// 2. Scheduled newsletters are sent, but only on the authenticated cron call (CRON_SECRET),
//    so a public visit can never trigger an email send.
export async function GET(request: NextRequest) {
  const promoted = await promoteDueNews()
  if (promoted) refreshHome()
  const secret = process.env.CRON_SECRET
  const isCron = !!secret && request.headers.get('authorization') === `Bearer ${secret}`
  const newsletters = isCron ? await sendDueCampaigns() : 0
  const indexed = isCron && promoted ? await submitRecent(1) : 0
  return NextResponse.json({ ok: true, promoted, newsletters, indexed })
}
