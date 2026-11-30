import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { SITE_URL } from '@/lib/site'
import StructuredData from '@/components/StructuredData'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Hydrometallurgy and Battery Recycling Events',
  description:
    'Upcoming conferences, symposia and trade shows in hydrometallurgy, battery recycling, critical minerals and metallurgical processing.',
  alternates: { canonical: '/events' },
  openGraph: { title: 'Hydrometallurgy and Battery Recycling Events | HydroMetInsight', description: 'Upcoming conferences, symposia and trade shows in hydrometallurgy, battery recycling, critical minerals and metallurgical processing.', url: '/events' },
}

// The events list is loaded on the client, so give crawlers a server-rendered list as well
async function getUpcoming(): Promise<{ title: string; slug: string }[]> {
  try {
    return await prisma.event.findMany({
      where: { published: true, startDate: { gte: new Date(Date.now() - 86400000) } },
      orderBy: { startDate: 'asc' },
      select: { title: true, slug: true },
      take: 50,
    })
  } catch {
    return []
  }
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const events = await getUpcoming()
  return (
    <>
      {events.length > 0 && (
        <StructuredData
          data={{
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'Hydrometallurgy and Battery Recycling Events',
            itemListElement: events.map((e: { title: string; slug: string }, i: number) => ({
              '@type': 'ListItem',
              position: i + 1,
              url: `${SITE_URL}/event/${e.slug}`,
              name: e.title,
            })),
          }}
        />
      )}
      {children}
      {events.length > 0 && (
        <nav aria-label="Upcoming events" className="sr-only">
          <ul>
            {events.map((e: { title: string; slug: string }) => (
              <li key={e.slug}>
                <a href={`/event/${e.slug}`}>{e.title}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  )
}
