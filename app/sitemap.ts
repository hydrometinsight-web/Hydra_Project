import { categoryGuide, hubTopics } from '@/lib/topics'
import { SITE_URL } from '@/lib/site'
import { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'
import { getFacilities, CATEGORIES, facilityHref } from '@/lib/atlas'
import { FACILITY_PAGES_INDEXED, NON_EDITORIAL_CATEGORY_SLUGS, isThinCategory, isThinEvent } from '@/lib/thinContent'

// Without this the sitemap is made once per release and new articles wait for the next one
export const revalidate = 900

/** Last edit of the fixed pages. Change it when their text changes. */
const PAGES = '2026-12-30'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL
  // A date that changes on every request teaches crawlers to ignore it, so lists carry the date of their newest content
  const last = async (find: Promise<{ updatedAt: Date } | null>) => (await find.catch(() => null))?.updatedAt ?? new Date(PAGES)
  const [newsAt, techAt, eventAt] = await Promise.all([
    last(prisma.news.findFirst({ where: { published: true }, orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } })),
    last(prisma.techInsight.findFirst({ where: { published: true }, orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } })),
    last(prisma.event.findFirst({ where: { published: true }, orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } })),
  ])

  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: newsAt,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${baseUrl}/news`,
      lastModified: newsAt,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/techinsight`,
      lastModified: techAt,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/glossary`,
      lastModified: new Date(PAGES),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/hydrocore`,
      lastModified: new Date(PAGES),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/conferences/2027`,
      lastModified: new Date(PAGES),
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/newsletter`,
      lastModified: new Date(PAGES),
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/editorial`,
      lastModified: new Date(PAGES),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/atlas`,
      lastModified: new Date(PAGES),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    ...CATEGORIES.filter((c) => c.enabled).map((c) => ({
      url: `${baseUrl}/atlas/${c.id}`,
      lastModified: new Date(PAGES),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...(FACILITY_PAGES_INDEXED ? getFacilities() : []).map((f) => ({
      url: `${baseUrl}${facilityHref(f)}`,
      lastModified: new Date(f.lastVerified),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    ...hubTopics().map((t) => ({
      url: `${baseUrl}/topics/${t.slug}`,
      lastModified: newsAt,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
    {
      url: `${baseUrl}/events`,
      lastModified: eventAt,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/calculations`,
      lastModified: new Date(PAGES),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    ...['molecular-weight', 'unit-converter', 'battery-recycling-acid'].map((slug) => ({
      url: `${baseUrl}/calculator/${slug}`,
      lastModified: new Date('2026-11-30'),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    {
      url: `${baseUrl}/calculator/equation-balancer`,
      lastModified: new Date('2026-12-23'),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(PAGES),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(PAGES),
      changeFrequency: 'yearly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(PAGES),
      changeFrequency: 'yearly',
      priority: 0.5,
    },
  ]

  // Dynamic pages - News
  const news = await prisma.news.findMany({
    // Site announcements (platform-updates) are noindex, so they stay out of the sitemap too.
    where: { published: true, NOT: { category: { slug: { in: NON_EDITORIAL_CATEGORY_SLUGS } } } },
    select: {
      slug: true,
      updatedAt: true,
    },
  })

  // Category landing pages (only categories with published news)
  const categories = await prisma.category.findMany({
    // 'platform-updates' only holds site announcements, so it stays out of the sitemap
    where: { news: { some: { published: true } }, slug: { not: 'platform-updates' } },
    select: { slug: true, updatedAt: true, _count: { select: { news: { where: { published: true } } } }, news: { where: { published: true }, select: { updatedAt: true }, orderBy: { updatedAt: 'desc' }, take: 1 } },
  })
  const categoryPages: MetadataRoute.Sitemap = categories.filter((c) => !isThinCategory(c._count.news) || categoryGuide(c.slug)).map((c) => ({
    url: `${baseUrl}/category/${c.slug}`,
    lastModified: c.news[0]?.updatedAt || c.updatedAt,
    changeFrequency: 'daily' as const,
    priority: 0.7,
  }))

  const newsPages: MetadataRoute.Sitemap = news.map((item) => ({
    url: `${baseUrl}/haber/${item.slug}`,
    lastModified: item.updatedAt,
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }))

  // Dynamic pages - TechInsight
  const techInsights = await prisma.techInsight.findMany({
    where: { published: true },
    select: {
      slug: true,
      updatedAt: true,
    },
  })

  const techInsightPages: MetadataRoute.Sitemap = techInsights.map((item) => ({
    url: `${baseUrl}/techinsight/${item.slug}`,
    lastModified: item.updatedAt,
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }))

  // Dynamic pages - Events
  const events = await prisma.event.findMany({
    where: { published: true },
    select: {
      slug: true,
      updatedAt: true,
      description: true,
    },
  })

  const eventPages: MetadataRoute.Sitemap = events.filter((e) => !isThinEvent(e.description)).map((item) => ({
    url: `${baseUrl}/event/${item.slug}`,
    lastModified: item.updatedAt,
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }))

  return [...staticPages, ...categoryPages, ...newsPages, ...techInsightPages, ...eventPages]
}

