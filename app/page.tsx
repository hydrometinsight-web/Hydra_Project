import { SITE_URL, SITE_DESCRIPTION, SOCIAL_PROFILES } from '@/lib/site'
import { prisma } from '@/lib/prisma'
import { upcomingEventsWhere } from '@/lib/events'
import { Suspense } from 'react'
import type { Metadata } from 'next'
import HomePageClient from '@/components/HomePageClient'
import StructuredData from '@/components/StructuredData'
import NewsletterPopup from '@/components/NewsletterPopup'
import ElementNav from '@/components/home/ElementNav'
import AtlasPreview from '@/components/home/AtlasPreview'
import HydroCoreTeaser from '@/components/home/HydroCoreTeaser'
import SeasonGreeting from '@/components/home/SeasonGreeting'
import { promoteDueNews } from '@/lib/scheduling'

// Served from cache and refreshed in the background; saving or publishing an article refreshes it at once (lib/refreshHome.ts)
export const revalidate = 300

export const metadata: Metadata = {
  title: { absolute: 'HydroMetInsight: Hydrometallurgy & Battery Recycling News' },
  description:
    'Independent news and technical insight on hydrometallurgy, battery recycling, rare earths and critical metals for engineers and industry professionals.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'HydroMetInsight: Hydrometallurgy & Battery Recycling News',
    description: 'Independent news and technical insight on hydrometallurgy, battery recycling, rare earths and critical metals.',
    type: 'website',
    url: '/',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'HydroMetInsight' }],
  },
}

// Only what the cards show. The article text stays out: with it the page weighed over 1 MB.
async function getNews() {
  return prisma.news.findMany({
    where: { published: true },
    orderBy: { createdAt: 'desc' },
    select: { id: true, slug: true, title: true, excerpt: true, imageUrl: true, heroImageUrl: true, featuredType: true, createdAt: true, category: { select: { name: true } } },
  })
}

/** Main headline first, then the three secondary ones, then the latest articles until there are four. */
function headlines<T extends { id: string; featuredType: string | null }>(news: T[]): T[] {
  const picked = ['main', 'secondary1', 'secondary2', 'secondary3'].flatMap((type) => news.find((n) => n.featuredType === type) ?? [])
  return [...picked, ...news.filter((n) => !picked.includes(n))].slice(0, 4)
}

async function getTechInsights() {
  return prisma.techInsight.findMany({
    where: { published: true },
    orderBy: { createdAt: 'desc' },
    take: 3,
    select: { id: true, slug: true, title: true, excerpt: true, imageUrl: true },
  })
}

async function getEvents() {
  // Only show upcoming or ongoing events (same rule as the /events page)
  return prisma.event.findMany({
    where: {
      published: true,
      ...upcomingEventsWhere(),
    },
    orderBy: { startDate: 'asc' },
    take: 20,
    select: { id: true, slug: true, title: true, description: true, location: true, startDate: true, endDate: true, imageUrl: true },
  })
}

async function getSponsors() {
  return prisma.sponsor.findMany({
    where: { active: true },
    orderBy: { createdAt: 'desc' },
  })
}

export default async function Home() {
  await promoteDueNews()
  const [allNews, techInsights, events, sponsors] = await Promise.all([getNews(), getTechInsights(), getEvents(), getSponsors()])
  const latestNews = headlines(allNews)

  const baseUrl = SITE_URL

  // Organization Structured Data
  const organizationStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'HydroMetInsight',
    url: baseUrl,
    logo: { '@type': 'ImageObject', url: `${baseUrl}/logo-square.png`, width: 512, height: 512 },
    image: `${baseUrl}/og-image.png`,
    description: SITE_DESCRIPTION,
    foundingDate: '2026',
    location: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: 'Madrid', addressCountry: 'ES' } },
    knowsAbout: [
      'Hydrometallurgy',
      'Battery recycling',
      'Black mass',
      'Critical minerals',
      'Solvent extraction',
      'Leaching',
      'Lithium',
      'Nickel and cobalt',
      'Rare earth elements',
      'Metal recovery',
    ],
    sameAs: SOCIAL_PROFILES,
  }

  // Website Structured Data
  const websiteStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'HydroMetInsight',
    alternateName: ['HydroMet Insight', 'hydrometinsight.com'],
    url: `${baseUrl}/`,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${baseUrl}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  }

  return (
    <>
      <StructuredData data={organizationStructuredData} />
      <StructuredData data={websiteStructuredData} />
      <SeasonGreeting />
      <Suspense fallback={<div className="w-full px-4 sm:px-6 lg:px-8 xl:px-12 py-6 max-w-7xl mx-auto"><div className="text-center py-12">Loading...</div></div>}>
        <h1 className="sr-only">Hydrometallurgy, critical minerals and battery recycling: news and technical insight</h1>
      <HomePageClient
          latestNews={latestNews}
          allNews={allNews}
          techInsights={techInsights}
          events={events}
          sponsors={sponsors}
          elementNav={<ElementNav />}
          atlasPreview={<AtlasPreview />}
          hydrocoreTeaser={<HydroCoreTeaser />}
        />
      </Suspense>
      <NewsletterPopup />
    </>
  )
}

