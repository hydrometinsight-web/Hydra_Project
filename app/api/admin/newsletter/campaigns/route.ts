import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sanitizeString, sanitizeHtml } from '@/lib/validation'
import { verifyAdminRequest } from '@/lib/adminAuth'


const verifyToken = verifyAdminRequest

export async function GET(request: NextRequest) {
  const user = await verifyToken(request)
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const campaigns = await prisma.newsletterCampaign.findMany({
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(campaigns)
  } catch (error) {
    console.error('Error fetching campaigns:', error)
    return NextResponse.json({ error: 'Failed to fetch campaigns' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const user = await verifyToken(request)
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { subject, content, htmlContent } = await request.json()

    if (!subject || !content) {
      return NextResponse.json({ error: 'Subject and content are required' }, { status: 400 })
    }

    // Sanitize inputs
    const sanitizedSubject = sanitizeString(subject, 200)
    const sanitizedContent = sanitizeString(content, 10000)
    const sanitizedHtmlContent = htmlContent ? sanitizeHtml(htmlContent) : null

    const campaign = await prisma.newsletterCampaign.create({
      data: {
        subject: sanitizedSubject,
        content: sanitizedContent,
        htmlContent: sanitizedHtmlContent,
        status: 'draft',
      },
    })

    return NextResponse.json(campaign, { status: 201 })
  } catch (error: any) {
    console.error('Error creating campaign:', error)
    return NextResponse.json({ error: 'Failed to create campaign' }, { status: 500 })
  }
}

