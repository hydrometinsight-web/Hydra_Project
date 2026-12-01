import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyToken } from '@/lib/security'
import { renderCampaign } from '@/lib/email'

async function admin(request: NextRequest) {
  const user = await verifyToken(request)
  return user && user.role === 'admin' ? user : null
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await admin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const campaign = await prisma.newsletterCampaign.findUnique({ where: { id: params.id } })
  if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
  const confirmed = await prisma.newsletter.count({ where: { active: true, confirmed: true } })
  const preview = renderCampaign(campaign, 'preview')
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
