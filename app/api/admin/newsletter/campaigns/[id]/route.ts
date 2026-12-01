import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyToken } from '@/lib/security'
import { renderCampaign } from '@/lib/email'
import { sanitizeHtml, sanitizeString } from '@/lib/validation'

async function admin(request: NextRequest) {
  const user = await verifyToken(request)
  return user && user.role === 'admin' ? user : null
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await admin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const campaign = await prisma.newsletterCampaign.findUnique({ where: { id: params.id } })
  if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
  const confirmed = await prisma.newsletter.count({ where: { active: true, confirmed: true } })
  const issue = campaign.sentAt
    ? await prisma.newsletterCampaign.count({ where: { status: 'sent', sentAt: { lte: campaign.sentAt } } })
    : (await prisma.newsletterCampaign.count({ where: { status: 'sent' } })) + 1
  const preview = renderCampaign(campaign, 'preview', { issue, date: campaign.sentAt || new Date() })
  return NextResponse.json({ campaign, previewHtml: preview.html, confirmedSubscribers: confirmed })
}

// Only drafts (or failed sends) can be deleted; sent campaigns stay as a record.
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await admin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const campaign = await prisma.newsletterCampaign.findUnique({ where: { id: params.id } })
  if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
  if (campaign.status === 'sent' || campaign.status === 'sending') {
    return NextResponse.json({ error: 'Sent campaigns cannot be deleted' }, { status: 400 })
  }
  await prisma.newsletterCampaign.delete({ where: { id: params.id } })
  return NextResponse.json({ message: 'Campaign deleted' })
}

// Edit a draft (or failed) campaign.
export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await admin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const campaign = await prisma.newsletterCampaign.findUnique({ where: { id: params.id } })
  if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
  if (campaign.status === 'sent' || campaign.status === 'sending') {
    return NextResponse.json({ error: 'Sent campaigns cannot be edited. Duplicate it instead.' }, { status: 400 })
  }
  const { subject, content, htmlContent } = (await request.json()) as { subject?: string; content?: string; htmlContent?: string }
  if (!subject || !content) return NextResponse.json({ error: 'Subject and content are required' }, { status: 400 })
  const updated = await prisma.newsletterCampaign.update({
    where: { id: params.id },
    data: {
      subject: sanitizeString(subject, 200),
      content: sanitizeString(content, 10000),
      htmlContent: htmlContent ? sanitizeHtml(htmlContent) : null,
      status: 'draft',
    },
  })
  return NextResponse.json(updated)
}

// Duplicate any campaign as a new draft.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await admin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const c = await prisma.newsletterCampaign.findUnique({ where: { id: params.id } })
  if (!c) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
  const copy = await prisma.newsletterCampaign.create({
    data: { subject: `Copy of ${c.subject}`.slice(0, 200), content: c.content, htmlContent: c.htmlContent, status: 'draft' },
  })
  return NextResponse.json(copy, { status: 201 })
}
