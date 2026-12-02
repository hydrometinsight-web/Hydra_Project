import { prisma } from '@/lib/prisma'

// Category kept out of public feeds and sitemaps (site announcements, not news)
export const HIDDEN_CATEGORY = 'platform-updates'

export function xmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

// CDATA cannot contain "]]>": split it so the section stays valid
export function cdata(s: string): string {
  return `<![CDATA[${s.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`
}

export async function publishedNews(opts: { take?: number; since?: Date } = {}) {
  return prisma.news.findMany({
    where: {
      published: true,
      ...(opts.since ? { createdAt: { gte: opts.since } } : {}),
      OR: [{ categoryId: null }, { category: { slug: { not: HIDDEN_CATEGORY } } }],
    },
    orderBy: { createdAt: 'desc' },
    take: opts.take,
    select: {
      title: true,
      slug: true,
      excerpt: true,
      imageUrl: true,
      createdAt: true,
      updatedAt: true,
      category: { select: { name: true } },
      tags: { select: { tag: { select: { name: true } } } },
    },
  })
}
