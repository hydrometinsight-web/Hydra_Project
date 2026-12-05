import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { SITE_URL } from '@/lib/site'
import StructuredData from '@/components/StructuredData'
import { eventDateRange, eventShortName } from '@/lib/eventSeo'

export const revalidate = 3600

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function parseYear(raw: string): number | null {
  if (!/^\d{4}$/.test(raw)) return null
  const y = Number(raw)
  return y >= 2026 && y <= 2035 ? y : null
}

type EventRow = {
  title: string
  slug: string
  location: string
  startDate: Date
  endDate: Date | null
  website: string | null
  description: string
}

async function getEvents(year: number): Promise<EventRow[]> {
  try {
    return await prisma.event.findMany({
      where: {
        published: true,
        startDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) },
      },
      orderBy: { startDate: 'asc' },
      select: { title: true, slug: true, location: true, startDate: true, endDate: true, website: true, description: true },
    })
  } catch {
    return []
  }
}

function plain(html: string, max = 200) {
  const t = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
  return t.length <= max ? t : t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…'
}

export async function generateMetadata({ params }: { params: { year: string } }): Promise<Metadata> {
  const year = parseYear(params.year)
  if (!year) return { title: 'Not found' }
  const title = `Hydrometallurgy & Battery Recycling Conferences ${year}: Dates and Venues`
  const names = (await getEvents(year)).slice(0, 3).map((e: EventRow) => eventShortName(e.title))
  const description = `The ${year} conferences we track in hydrometallurgy, battery recycling and critical metals processing, month by month${names.length ? `: ${names.join(', ')} and more` : ''}, with dates, cities and official links.`
  return {
    title,
    description,
    alternates: { canonical: `/conferences/${year}` },
    openGraph: { title, description, url: `/conferences/${year}`, type: 'website' },
  }
}

export default async function ConferencesYearPage({ params }: { params: { year: string } }) {
  const year = parseYear(params.year)
  if (!year) notFound()
  const events = await getEvents(year)

  const byMonth = new Map<number, EventRow[]>()
  for (const e of events) {
    const m = e.startDate.getUTCMonth()
    byMonth.set(m, [...(byMonth.get(m) || []), e])
  }

  const listData = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Hydrometallurgy and battery recycling conferences ${year}`,
    itemListElement: events.map((e: EventRow, i: number) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${SITE_URL}/event/${e.slug}`,
      name: e.title,
    })),
  }

  return (
    <>
      {events.length > 0 && <StructuredData data={listData} />}
      <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-12 py-8 max-w-5xl mx-auto">
        <Link href="/events" className="text-gray-600 hover:text-lime-700 mb-4 inline-block text-sm transition-colors">
          ← All events
        </Link>
        <p className="font-mono text-xs tracking-wider text-lime-800">CONFERENCE GUIDE</p>
        <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mt-2">
          Hydrometallurgy and battery recycling conferences {year}
        </h1>
        <p className="text-gray-700 mt-4 leading-relaxed max-w-3xl">
          The {year} conferences and trade shows we follow for hydrometallurgy, battery recycling and critical metals
          processing, in date order. Each entry links to our event page and to the organiser&apos;s official site. Dates
          and venues are taken from the organisers; check their sites before booking travel.
        </p>

        {events.length === 0 ? (
          <p className="mt-10 text-gray-600">No {year} events are listed yet.</p>
        ) : (
          <div className="mt-10 space-y-10">
            {Array.from(byMonth.entries()).map(([m, list]) => (
              <section key={m} aria-labelledby={`m-${m}`}>
                <h2 id={`m-${m}`} className="text-xl font-bold text-gray-900 border-b border-gray-200 pb-2">
                  {MONTHS[m]} {year}
                </h2>
                <ul className="mt-4 space-y-4">
                  {list.map((e: EventRow) => (
                    <li key={e.slug} className="rounded-lg border border-gray-200 bg-white p-5">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-lg font-bold text-gray-900">
                            <Link href={`/event/${e.slug}`} className="hover:text-lime-700">
                              {e.title}
                            </Link>
                          </h3>
                          <p className="text-sm text-gray-700 mt-1">
                            <span className="font-semibold">{eventDateRange(e.startDate, e.endDate, true)}</span>
                            <span> · {e.location}</span>
                          </p>
                        </div>
                        <span className="font-mono text-xs text-lime-800 shrink-0">{eventShortName(e.title)}</span>
                      </div>
                      {e.description && <p className="text-sm text-gray-600 mt-3 leading-relaxed">{plain(e.description)}</p>}
                      <div className="flex flex-wrap gap-4 mt-3 text-sm font-semibold">
                        <Link href={`/event/${e.slug}`} className="text-lime-800 hover:text-lime-900">
                          Event details →
                        </Link>
                        {e.website && (
                          <a href={e.website} target="_blank" rel="noopener noreferrer" className="text-gray-700 hover:text-gray-900">
                            Official site ↗
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <p className="mt-12 text-sm text-gray-600">
          Organising a {year} event in this field? <Link href="/contact" className="text-lime-800 underline">Tell us</Link> and we will
          review it for the list.
        </p>
      </div>
    </>
  )
}
