// Sending a newsletter campaign to all confirmed subscribers.
// Used by the admin "Send" button and by the cron for scheduled campaigns.
import { prisma } from '@/lib/prisma'
import { emailConfigured, newToken, renderCampaign, sendBatch } from '@/lib/email'

export type SendResult = { ok: true; sent: number; failed: number } | { ok: false; status: number; error: string }

// Sends a campaign that has already been claimed (status set to 'sending' by the caller).
async function deliver(campaignId: string): Promise<SendResult> {
  try {
    const campaign = await prisma.newsletterCampaign.findUnique({ where: { id: campaignId } })
    if (!campaign) return { ok: false, status: 404, error: 'Campaign not found' }

    const subscribers = await prisma.newsletter.findMany({ where: { active: true, confirmed: true } })
    if (subscribers.length === 0) {
      await prisma.newsletterCampaign.update({ where: { id: campaignId }, data: { status: 'failed' } })
      return { ok: false, status: 400, error: 'No confirmed subscribers found' }
    }
    await prisma.newsletterCampaign.update({ where: { id: campaignId }, data: { recipients: subscribers.length } })

    const issue = (await prisma.newsletterCampaign.count({ where: { status: 'sent' } })) + 1
    const messages = []
    for (const s of subscribers) {
      let token = s.token
      if (!token) {
        token = newToken()
        await prisma.newsletter.update({ where: { id: s.id }, data: { token } })
      }
      messages.push({ to: s.email, ...renderCampaign(campaign, token, { issue }) })
    }

    const result = await sendBatch(messages)
    if (result.errors.length) console.error('[newsletter] send errors:', result.errors)

    await prisma.newsletterCampaign.update({
      where: { id: campaignId },
      data: result.sent > 0 ? { status: 'sent', sentAt: new Date(), recipients: result.sent } : { status: 'failed' },
    })
    if (result.sent === 0) return { ok: false, status: 502, error: result.errors[0] || 'Sending failed' }
    return { ok: true, sent: result.sent, failed: result.failed }
  } catch (error) {
    console.error('[newsletter] send failed:', error)
    try {
      await prisma.newsletterCampaign.update({ where: { id: campaignId }, data: { status: 'failed' } })
    } catch {}
    return { ok: false, status: 500, error: 'Failed to send newsletter' }
  }
}

// Manual send from the admin panel: draft, failed or scheduled campaigns.
export async function sendCampaignNow(campaignId: string): Promise<SendResult> {
  if (!emailConfigured()) return { ok: false, status: 503, error: 'Email sending is not configured (RESEND_API_KEY missing).' }
  // Claim atomically so a double click or a parallel cron run cannot send twice.
  const claimed = await prisma.newsletterCampaign.updateMany({
    where: { id: campaignId, status: { in: ['draft', 'failed', 'scheduled'] } },
    data: { status: 'sending', scheduledAt: null },
  })
  if (claimed.count === 0) {
    const exists = await prisma.newsletterCampaign.findUnique({ where: { id: campaignId }, select: { id: true } })
    return exists
      ? { ok: false, status: 400, error: 'Campaign already sent or is being sent' }
      : { ok: false, status: 404, error: 'Campaign not found' }
  }
  return deliver(campaignId)
}

// Cron: sends every scheduled campaign whose time has come.
export async function sendDueCampaigns(): Promise<number> {
  if (!emailConfigured()) return 0
  const due = await prisma.newsletterCampaign.findMany({
    where: { status: 'scheduled', scheduledAt: { lte: new Date() } },
    select: { id: true },
    orderBy: { scheduledAt: 'asc' },
  })
  let sent = 0
  for (const { id } of due) {
    const claimed = await prisma.newsletterCampaign.updateMany({
      where: { id, status: 'scheduled' },
      data: { status: 'sending' },
    })
    if (claimed.count === 0) continue
    const r = await deliver(id)
    if (r.ok) sent++
    console.log('[newsletter] scheduled campaign', id, r.ok ? `sent to ${r.sent}` : `failed: ${r.error}`)
  }
  return sent
}
