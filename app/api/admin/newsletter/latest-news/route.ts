import { NextRequest, NextResponse } from 'next/server'
import { verifyToken } from '@/lib/security'
import { prisma } from '@/lib/prisma'
import { SITE_URL, escapeHtml } from '@/lib/email'

// Returns an email-safe HTML block (and plain text) with the latest published articles,
// ready to drop into a campaign.
export async function GET(request: NextRequest) {
  const user = await verifyToken(request)
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const limit = Math.min(10, Math.max(1, Number(request.nextUrl.searchParams.get('limit')) || 5))
  const items = await prisma.news.findMany({
    where: { published: true },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { title: true, slug: true, excerpt: true, imageUrl: true, createdAt: true, category: { select: { name: true } } },
  })
  const abs = (u?: string | null) => (!u ? '' : u.startsWith('http') ? u : `${SITE_URL}${u.startsWith('/') ? '' : '/'}${u}`)
  const html = items
    .map((n) => {
      const url = `${SITE_URL}/haber/${n.slug}`
      const img = abs(n.imageUrl)
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px"><tr>${
        img
          ? `<td width="140" valign="top" style="padding-right:14px"><a href="${url}"><img src="${img}" width="140" alt="" style="display:block;width:140px;border-radius:6px;border:0"></a></td>`
          : ''
      }<td valign="top">${
        n.category?.name ? `<div style="font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#4d7c0f;font-weight:bold;margin-bottom:4px">${escapeHtml(n.category.name)}</div>` : ''
      }<a href="${url}" style="font-size:16px;font-weight:bold;color:#111827;text-decoration:none;line-height:1.35">${escapeHtml(n.title)}</a>${
        n.excerpt ? `<p style="margin:6px 0 0;font-size:14px;color:#4b5563;line-height:1.5">${escapeHtml(n.excerpt)}</p>` : ''
      }<p style="margin:6px 0 0"><a href="${url}" style="font-size:13px;color:#4d7c0f;font-weight:bold;text-decoration:none">Read more →</a></p></td></tr></table>`
    })
    .join('\n')
  const text = items.map((n) => `${n.title}\n${n.excerpt || ''}\n${SITE_URL}/haber/${n.slug}`).join('\n\n')
  return NextResponse.json({ html, text, count: items.length })
}
