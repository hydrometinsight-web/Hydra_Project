import { NextRequest, NextResponse } from 'next/server'
import { verifyToken } from '@/lib/security'
import { renderCampaign } from '@/lib/email'
import { sanitizeHtml } from '@/lib/validation'
import { prisma } from '@/lib/prisma'

// Live preview for the campaign editor: returns the exact email HTML.
export async function POST(request: NextRequest) {
  const user = await verifyToken(request)
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { subject = '', content = '', htmlContent = '' } = await request.json()
  const issue = (await prisma.newsletterCampaign.count({ where: { status: 'sent' } })) + 1
  const r = renderCampaign({ subject, content, htmlContent: htmlContent ? sanitizeHtml(htmlContent) : null }, 'preview', { issue })
  return NextResponse.json({ html: r.html })
}
