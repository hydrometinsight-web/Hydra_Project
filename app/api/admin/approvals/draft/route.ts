import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminRequest } from '@/lib/adminAuth'
import { SHEET_CATEGORY_TO_SLUG } from '@/lib/approvals'
import { sanitizeSlug } from '@/lib/validation'

export const dynamic = 'force-dynamic'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Creates an unpublished draft from an approved sheet row and returns its id for the editor.
export async function POST(request: NextRequest) {
  const admin = await verifyAdminRequest(request)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { code } = (await request.json().catch(() => ({}))) as { code?: string }
  const item = code ? await prisma.approvalItem.findUnique({ where: { code } }) : null
  if (!item) return NextResponse.json({ error: 'Row not found; sync the sheet first.' }, { status: 404 })

  const existing = await prisma.news.findFirst({ where: { sourceCode: item.code }, select: { id: true } })
  if (existing) return NextResponse.json({ id: existing.id, existed: true })

  const base = sanitizeSlug(item.title.toLowerCase().replace(/\[[^\]]*\]/g, '')).slice(0, 80) || item.code.toLowerCase()
  let slug = base
  for (let i = 2; await prisma.news.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${base}-${i}`

  const catSlug = item.category ? SHEET_CATEGORY_TO_SLUG[item.category] : undefined
  const category = catSlug ? await prisma.category.findFirst({ where: { slug: catSlug }, select: { id: true } }) : null

  const content = [
    `<p><em>Draft created from approval sheet row ${esc(item.code)}. Rewrite in English before publishing.</em></p>`,
    item.summary ? `<p>${esc(item.summary)}</p>` : '',
    item.note ? `<p><strong>Notes:</strong> ${esc(item.note)}</p>` : '',
    item.sourceUrl ? `<p><em>Sources: <a href="${esc(item.sourceUrl)}">${esc(item.sourceUrl)}</a></em></p>` : '',
  ].join('\n')

  const news = await prisma.news.create({
    data: {
      title: item.title.slice(0, 500),
      slug,
      content,
      published: false,
      sourceCode: item.code,
      categoryId: category?.id || null,
      authorId: admin.userId,
    },
    select: { id: true },
  })
  return NextResponse.json({ id: news.id, existed: false })
}
