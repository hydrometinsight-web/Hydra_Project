import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import jwt from 'jsonwebtoken'
import { emailConfigured, layout, newToken, sendBatch, textToHtml, unsubscribeHeaders, unsubscribeUrl } from '@/lib/email'

export const maxDuration = 60

const JWT_SECRET = process.env.NEXTAUTH_SECRET || 'your-secret-key'

async function verifyToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null
  try {
    return jwt.verify(authHeader.substring(7), JWT_SECRET) as { userId: string; role: string }
  } catch {
    return null
  }
}

export async function POST(request: NextRequest) {
  const user = await verifyToken(request)
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!emailConfigured()) {
    return NextResponse.json({ error: 'Email sending is not configured (RESEND_API_KEY missing).' }, { status: 503 })
  }

  let campaignId: string | null = null
  try {
    const body = (await request.json()) as { campaignId?: string; testEmail?: string }
    campaignId = body.campaignId ?? null
    if (!campaignId) return NextResponse.json({ error: 'Campaign ID is required' }, { status: 400 })

    const campaign = await prisma.newsletterCampaign.findUnique({ where: { id: campaignId } })
    if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })

    const inner = campaign.htmlContent?.trim() ? campaign.htmlContent : textToHtml(campaign.content)
    const build = (to: string, token: string) => ({
      to,
      subject: campaign.subject,
      html: layout(
        inner,
        `You receive this because you subscribed to the HydroMetInsight newsletter. <a href="${unsubscribeUrl(token)}" style="color:#4d7c0f">Unsubscribe</a>.<br>`
      ),
      text: `${campaign.content}\n\n--\nUnsubscribe: ${unsubscribeUrl(token)}`,
      headers: unsubscribeHeaders(token),
    })

    // Test send: one email to the given address, campaign status unchanged.
    if (body.testEmail) {
      const r = await sendBatch([{ ...build(body.testEmail, 'test'), subject: `[TEST] ${campaign.subject}` }])
      if (r.sent !== 1) return NextResponse.json({ error: r.errors[0] || 'Test send failed' }, { status: 502 })
      return NextResponse.json({ message: `Test email sent to ${body.testEmail}` })
    }

    if (campaign.status === 'sent' || campaign.status === 'sending') {
      return NextResponse.json({ error: 'Campaign already sent or is being sent' }, { status: 400 })
    }

    const subscribers = await prisma.newsletter.findMany({ where: { active: true, confirmed: true } })
    if (subscribers.length === 0) return NextResponse.json({ error: 'No confirmed subscribers found' }, { status: 400 })

    await prisma.newsletterCampaign.update({
      where: { id: campaignId },
      data: { status: 'sending', recipients: subscribers.length },
    })

    const messages = []
    for (const s of subscribers) {
      let token = s.token
      if (!token) {
        token = newToken()
        await prisma.newsletter.update({ where: { id: s.id }, data: { token } })
      }
      messages.push(build(s.email, token))
    }

    const result = await sendBatch(messages)
    if (result.errors.length) console.error('[newsletter] send errors:', result.errors)

    await prisma.newsletterCampaign.update({
      where: { id: campaignId },
      data: result.sent > 0 ? { status: 'sent', sentAt: new Date(), recipients: result.sent } : { status: 'failed' },
    })

    if (result.sent === 0) return NextResponse.json({ error: result.errors[0] || 'Sending failed' }, { status: 502 })
    return NextResponse.json({
      message: `Newsletter sent to ${result.sent} subscribers${result.failed ? ` (${result.failed} failed)` : ''}`,
      recipients: result.sent,
      failed: result.failed,
    })
  } catch (error) {
    console.error('Error sending newsletter:', error)
    if (campaignId) {
      try {
        await prisma.newsletterCampaign.update({ where: { id: campaignId }, data: { status: 'failed' } })
      } catch {}
    }
    return NextResponse.json({ error: 'Failed to send newsletter' }, { status: 500 })
  }
}
