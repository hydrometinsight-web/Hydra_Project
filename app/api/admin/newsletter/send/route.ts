import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { emailConfigured, renderCampaign, sendBatch } from '@/lib/email'
import { verifyAdminRequest } from '@/lib/adminAuth'
import { sendCampaignNow } from '@/lib/newsletterSend'

export const maxDuration = 300

// POST { campaignId }                       send now to all confirmed subscribers
// POST { campaignId, testEmail }            send one test copy
// POST { campaignId, scheduleAt: ISO date } send automatically at that time (cron, every 5 minutes)
// POST { campaignId, cancelSchedule: true } back to draft
export async function POST(request: NextRequest) {
  const user = await verifyAdminRequest(request)
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = (await request.json().catch(() => ({}))) as {
    campaignId?: string
    testEmail?: string
    scheduleAt?: string
    cancelSchedule?: boolean
  }
  const campaignId = body.campaignId
  if (!campaignId) return NextResponse.json({ error: 'Campaign ID is required' }, { status: 400 })

  if (body.cancelSchedule) {
    const r = await prisma.newsletterCampaign.updateMany({
      where: { id: campaignId, status: 'scheduled' },
      data: { status: 'draft', scheduledAt: null },
    })
    if (r.count === 0) return NextResponse.json({ error: 'Campaign is not scheduled' }, { status: 400 })
    return NextResponse.json({ message: 'Schedule cancelled; the campaign is a draft again.' })
  }

  if (body.scheduleAt) {
    const at = new Date(body.scheduleAt)
    if (isNaN(at.getTime())) return NextResponse.json({ error: 'Invalid date' }, { status: 400 })
    if (at.getTime() < Date.now() + 60_000) return NextResponse.json({ error: 'Pick a time at least a minute from now' }, { status: 400 })
    if (!emailConfigured()) return NextResponse.json({ error: 'Email sending is not configured (RESEND_API_KEY missing).' }, { status: 503 })
    const r = await prisma.newsletterCampaign.updateMany({
      where: { id: campaignId, status: { in: ['draft', 'failed', 'scheduled'] } },
      data: { status: 'scheduled', scheduledAt: at },
    })
    if (r.count === 0) return NextResponse.json({ error: 'Campaign already sent or is being sent' }, { status: 400 })
    return NextResponse.json({ message: `Scheduled for ${at.toISOString()}`, scheduledAt: at.toISOString() })
  }

  if (body.testEmail) {
    if (!emailConfigured()) return NextResponse.json({ error: 'Email sending is not configured (RESEND_API_KEY missing).' }, { status: 503 })
    const campaign = await prisma.newsletterCampaign.findUnique({ where: { id: campaignId } })
    if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
    const issue = (await prisma.newsletterCampaign.count({ where: { status: 'sent' } })) + 1
    const r = await sendBatch([{ to: body.testEmail, ...renderCampaign(campaign, 'test', { issue }), subject: `[TEST] ${campaign.subject}` }])
    if (r.sent !== 1) return NextResponse.json({ error: r.errors[0] || 'Test send failed' }, { status: 502 })
    return NextResponse.json({ message: `Test email sent to ${body.testEmail}` })
  }

  const r = await sendCampaignNow(campaignId)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({
    message: `Newsletter sent to ${r.sent} subscribers${r.failed ? ` (${r.failed} failed)` : ''}`,
    recipients: r.sent,
    failed: r.failed,
  })
}
