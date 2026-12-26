import { hubTopics } from '@/lib/topics'
import { SITE_URL } from '@/lib/site'
import { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'
import { getFacilities, CATEGORIES, facilityHref } from '@/lib/atlas'
import { FACILITY_PAGES_INDEXED, NON_EDITORIAL_CATEGORY_SLUGS, isThinCategory, isThinEvent } from '@/lib/thinContent'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL

  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${baseUrl}/news`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/techinsight`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/hydrocore`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/conferences/2027`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/newsletter`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/editorial`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/atlas`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    ...CATEGORIES.filter((c) => c.enabled).map((c) => ({
      url: `${baseUrl}/atlas/${c.id}`,
      lastModified: new Date(),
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
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
    {
      url: `${baseUrl}/events`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/calculations`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    ...['unit-converter', 'battery-recycling-acid'].map((slug) => ({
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
      url: `${baseUrl}/calculator/molecular-weight`,
      lastModified: new Date('2026-12-26'),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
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
  const categoryPages: MetadataRoute.Sitemap = categories.filter((c) => !isThinCategory(c._count.news)).map((c) => ({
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

