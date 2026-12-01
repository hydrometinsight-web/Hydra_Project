import { NextRequest, NextResponse } from 'next/server'
import { verifyToken } from '@/lib/security'
import { prisma } from '@/lib/prisma'
import { SITE_URL, buttonHtml, chip, escapeHtml, sectionHeader } from '@/lib/email'
import { getFacilities } from '@/lib/atlas'

const abs = (u?: string | null) => (!u ? '' : u.startsWith('http') ? u : `${SITE_URL}${u.startsWith('/') ? '' : '/'}${u}`)
const GRADIENTS = ['#1e3a8a,#3b82f6', '#4c1d95,#c084fc', '#78350f,#d97706', '#14532d,#65a30d']

// Email-safe newsletter blocks built from the latest published articles:
// intro, a large top story, smaller "more news" rows and an Atlas spotlight.
export async function GET(request: NextRequest) {
  const user = await verifyToken(request)
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const limit = Math.min(10, Math.max(1, Number(request.nextUrl.searchParams.get('limit')) || 5))
  const withIntro = request.nextUrl.searchParams.get('intro') !== '0'
  const withAtlas = request.nextUrl.searchParams.get('atlas') !== '0'

  const items = await prisma.news.findMany({
    where: { published: true },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { title: true, slug: true, excerpt: true, imageUrl: true, category: { select: { name: true } } },
  })
  if (!items.length) return NextResponse.json({ html: '', text: '', count: 0 })

  const url = (slug: string) => `${SITE_URL}/haber/${slug}`
  const [top, ...rest] = items
  const topImg = abs(top.imageUrl)

  const parts: string[] = []
  if (withIntro) {
    parts.push(
      `<h1 style="font-size:22px;line-height:1.25;margin:0 0 8px">This week in hydrometallurgy &#9879;&#65039;</h1>`,
      `<p style="margin:0 0 22px;color:#374151">Hello! Here is what happened in battery recycling, rare earths and critical minerals, in five minutes.</p>`
    )
  }
  parts.push(
    sectionHeader('Top story'),
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;margin:0 0 18px">
${topImg ? `<tr><td><a href="${url(top.slug)}"><img src="${topImg}" width="544" alt="" style="display:block;width:100%;max-width:544px;height:auto;border:0"></a></td></tr>` : ''}
<tr><td style="padding:14px 16px 16px">
${top.category?.name ? `<div style="margin-bottom:6px">${chip(top.category.name)}</div>` : ''}
<a href="${url(top.slug)}" style="font-size:18px;font-weight:bold;line-height:1.3;color:#111827;text-decoration:none">${escapeHtml(top.title)}</a>
${top.excerpt ? `<p style="margin:6px 0 8px;font-size:14px;color:#4b5563;line-height:1.55">${escapeHtml(top.excerpt)}</p>` : ''}
<a href="${url(top.slug)}" style="font-size:13px;font-weight:bold;color:#4d7c0f;text-decoration:none">Read the story &rarr;</a>
</td></tr></table>`
  )

  if (rest.length) {
    parts.push(sectionHeader('More news'))
    rest.forEach((n, i) => {
      const img = abs(n.imageUrl)
      const thumb = img
        ? `<a href="${url(n.slug)}"><img src="${img}" width="110" alt="" style="display:block;width:110px;height:78px;object-fit:cover;border-radius:8px;border:0"></a>`
        : `<div style="width:110px;height:78px;border-radius:8px;background:#65a30d;background-image:linear-gradient(135deg,${GRADIENTS[i % GRADIENTS.length]})"></div>`
      parts.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #f1f5f9"><tr>
<td width="110" valign="top" style="padding:12px 14px 12px 0">${thumb}</td>
<td valign="top" style="padding:12px 0">
${n.category?.name ? `<div style="margin-bottom:4px">${chip(n.category.name)}</div>` : ''}
<a href="${url(n.slug)}" style="font-size:15px;font-weight:bold;line-height:1.3;color:#111827;text-decoration:none">${escapeHtml(n.title)}</a>
<div style="margin-top:4px"><a href="${url(n.slug)}" style="font-size:13px;font-weight:bold;color:#4d7c0f;text-decoration:none">Read &rarr;</a></div>
</td></tr></table>`)
    })
  }

  if (withAtlas) {
    const ree = getFacilities('rare-earths').length
    const all = getFacilities().length
    parts.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 10px;background:#0b0f14;border-radius:10px"><tr>
<td width="80" align="center" style="padding:18px 0 18px 18px;font-size:34px;font-weight:bold;color:#a3e635">${all}</td>
<td style="padding:18px;color:#e5e7eb;font-size:14px;line-height:1.55"><b style="color:#a3e635">Atlas spotlight:</b> the HydroMetInsight Atlas now maps ${all} plants, including ${ree} rare earth and scandium sites.<br><br>${buttonHtml('Explore the map', `${SITE_URL}/atlas`)}</td>
</tr></table>`)
  }

  const text = [
    withIntro ? 'This week in hydrometallurgy' : '',
    ...items.map((n) => `${n.title}\n${n.excerpt || ''}\n${url(n.slug)}`),
    withAtlas ? `Atlas: ${SITE_URL}/atlas` : '',
  ]
    .filter(Boolean)
    .join('\n\n')

  return NextResponse.json({ html: parts.join('\n'), text, count: items.length })
}
