import Link from 'next/link'
import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { format } from 'date-fns'
import { enUS } from 'date-fns/locale'
import { searchTerms, textSearchWhere, scoreText, snippet, freshness, correctQuery } from '@/lib/search'
import { getFacilities, facilityHref, categoryById } from '@/lib/atlas'
import { TOPICS } from '@/lib/topics'

// Site-wide search across news, tech insights, events, atlas facilities and topic guides.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search HydroMetInsight news, technical insights, events and the facility atlas.',
  robots: { index: false, follow: true },
  alternates: { canonical: '/search' },
}

type Hit = { href: string; title: string; meta: string; text: string; score: number; date?: Date }

const CANDIDATES = 150

const TOOLS = [
  { href: '/calculator/equation-balancer', title: 'Chemical Equation Balancer', text: 'Balance any reaction, including ionic and redox equations, then get the mass and moles of every substance.', words: 'stoichiometry redox moles' },
  { href: '/calculator/molecular-weight', title: 'Molecular Weight Calculator', text: 'Molecular weight of any chemical formula, with common compounds and elements to pick from.', words: 'molar mass formula' },
  { href: '/calculator/unit-converter', title: 'Unit Converter', text: 'Convert the units used in process engineering.', words: 'conversion ppm' },
  { href: '/calculator/battery-recycling-acid', title: 'Battery Recycling Acid Calculator', text: 'Acid needed to leach black mass.', words: 'sulfuric sulphuric consumption leaching black mass' },
  { href: '/hydrocore', title: 'HydroCore', text: 'Mass balance, SX staging, CCD washing, electrowinning and other hydrometallurgy tools, in private preview.', words: 'software flowsheet simulation mccabe thiele rare earth separation factor neutralisation acid consumption pfd p&id' },
]

async function searchAll(q: string) {
  const newsWhere = textSearchWhere(q, ['title', 'excerpt', 'content'])
  const insightWhere = textSearchWhere(q, ['title', 'excerpt', 'content'])
  const eventWhere = textSearchWhere(q, ['title', 'description', 'location'])
  if (!newsWhere || !insightWhere || !eventWhere) return null

  const [news, insights, events] = await Promise.all([
    prisma.news
      .findMany({
        where: { published: true, ...newsWhere },
        orderBy: { createdAt: 'desc' },
        take: CANDIDATES,
        select: { title: true, slug: true, excerpt: true, content: true, createdAt: true, category: { select: { name: true } } },
      })
      .catch(() => []),
    prisma.techInsight
      .findMany({
        where: { published: true, ...insightWhere },
        orderBy: { createdAt: 'desc' },
        take: CANDIDATES,
        select: { title: true, slug: true, excerpt: true, content: true, createdAt: true },
      })
      .catch(() => []),
    prisma.event
      .findMany({
        where: { published: true, ...eventWhere },
        orderBy: { startDate: 'desc' },
        take: 40,
        select: { title: true, slug: true, description: true, location: true, startDate: true },
      })
      .catch(() => []),
  ])

  const withDate = (score: number, date: Date) => (score > 0 ? score + freshness(date) : 0)
  const rank = (hits: Hit[], n: number) =>
    hits
      .filter((h) => h.score > 0)
      .sort((a, b) => b.score - a.score || (b.date?.getTime() || 0) - (a.date?.getTime() || 0))
      .slice(0, n)

  const newsHits = rank(
    news.map((n) => ({
      href: `/haber/${n.slug}`,
      title: n.title,
      meta: [n.category?.name, format(n.createdAt, 'MMM d, yyyy', { locale: enUS })].filter(Boolean).join(' · '),
      text: snippet(q, n.excerpt || n.content),
      score: withDate(scoreText(q, { title: n.title, summary: n.excerpt, body: n.content }), n.createdAt),
      date: n.createdAt,
    })),
    25
  )

  const insightHits = rank(
    insights.map((n) => ({
      href: `/techinsight/${n.slug}`,
      title: n.title,
      meta: `Tech Insight · ${format(n.createdAt, 'MMM d, yyyy', { locale: enUS })}`,
      text: snippet(q, n.excerpt || n.content),
      score: withDate(scoreText(q, { title: n.title, summary: n.excerpt, body: n.content }), n.createdAt),
      date: n.createdAt,
    })),
    10
  )

  const eventHits = rank(
    events.map((e) => ({
      href: `/event/${e.slug}`,
      title: e.title,
      meta: `${format(e.startDate, 'MMM d, yyyy', { locale: enUS })} · ${e.location}`,
      text: snippet(q, e.description),
      score: scoreText(q, { title: e.title, summary: e.location, body: e.description }),
      date: e.startDate,
    })),
    10
  )

  const facilityHits = rank(
    getFacilities().map((f) => ({
      href: facilityHref(f),
      title: f.name,
      meta: [f.company, `${f.city}, ${f.country}`, categoryById(f.category)?.label].filter(Boolean).join(' · '),
      text: f.summary,
      score: scoreText(q, {
        title: `${f.name} ${f.company} ${f.parent || ''}`,
        summary: `${f.city} ${f.country} ${f.region} ${f.processes.join(' ')}`,
        body: f.summary,
      }),
    })),
    10
  )

  const topicHits = rank(
    TOPICS.map((t) => ({
      href: t.kind === 'hub' ? `/topics/${t.slug}` : `/category/${t.slug}`,
      title: t.h1,
      meta: 'Topic guide',
      text: t.metaDescription,
      score: scoreText(q, { title: `${t.name} ${t.keywords.join(' ')}`, summary: t.metaDescription, body: t.intro.join(' ') }),
    })),
    3
  )

  const toolHits = rank(
    TOOLS.map((t) => ({ href: t.href, title: t.title, meta: 'Calculator or tool', text: t.text, score: scoreText(q, { title: t.title, summary: `${t.text} calculator tool`, body: t.words }) })),
    5
  )

  return { newsHits, insightHits, eventHits, facilityHits, topicHits, toolHits, total: newsHits.length + insightHits.length + eventHits.length + facilityHits.length + topicHits.length + toolHits.length }
}

/** Nothing found: look for the closest spelling among the words the site uses. */
async function respell(q: string): Promise<string | null> {
  const titles = await prisma.news.findMany({ where: { published: true }, orderBy: { createdAt: 'desc' }, take: 300, select: { title: true, excerpt: true } }).catch(() => [])
  return correctQuery(q, [
    ...titles.flatMap((n) => [n.title, n.excerpt || '']),
    ...TOPICS.flatMap((t) => [t.name, ...t.keywords, ...t.intro]),
    ...getFacilities().map((f) => `${f.name} ${f.company} ${f.parent || ''} ${f.city} ${f.country} ${f.processes.join(' ')}`),
    ...TOOLS.map((t) => `${t.title} ${t.text} ${t.words}`),
  ])
}

function Section({ title, hits }: { title: string; hits: Hit[] }) {
  if (hits.length === 0) return null
  return (
    <section className="mb-10">
      <h2 className="text-lg font-semibold text-gray-900 mb-3">
        {title} <span className="text-gray-400 font-normal">({hits.length})</span>
      </h2>
      <ul className="space-y-3">
        {hits.map((h) => (
          <li key={h.href} className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow">
            <Link href={h.href} className="text-lime-800 hover:underline font-semibold text-lg">
              {h.title}
            </Link>
            <div className="text-xs text-gray-500 mt-1">{h.meta}</div>
            {h.text && <p className="text-sm text-gray-700 mt-2 line-clamp-2">{h.text}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default async function SearchPage({ searchParams }: { searchParams?: { q?: string } }) {
  const q = (searchParams?.q || '').slice(0, 120).trim()
  const terms = searchTerms(q)
  let results = q && terms.length ? await searchAll(q) : null
  let corrected: string | null = null
  if (results?.total === 0) {
    corrected = await respell(q)
    const again = corrected ? await searchAll(corrected) : null
    if (again?.total) results = again
    else corrected = null
  }
  const total = results?.total ?? 0

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-4">Search</h1>
      <form action="/search" method="get" role="search" className="flex gap-2 mb-8">
        <label htmlFor="site-search" className="sr-only">Search HydroMetInsight</label>
        <input
          id="site-search"
          name="q"
          type="search"
          defaultValue={q}
          autoFocus={!q}
          placeholder="e.g. black mass, lithium hydroxide, solvent extraction"
          className="flex-1 rounded-lg border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-lime-500"
        />
        <button type="submit" className="rounded-lg bg-gray-900 px-5 py-3 text-white font-medium hover:bg-gray-800">
          Search
        </button>
      </form>

      {!q && (
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-3">Browse topics</h2>
          <div className="flex flex-wrap gap-2">
            {TOPICS.map((t) => (
              <Link
                key={t.slug}
                href={t.kind === 'hub' ? `/topics/${t.slug}` : `/category/${t.slug}`}
                className="rounded-full bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-200"
              >
                {t.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      {q && (
        <p className="text-sm text-gray-600 mb-6">
          {total === 0 ? (
            <>No results for <strong>{q}</strong>. Try fewer or different words.</>
          ) : corrected ? (
            <>No results for <strong>{q}</strong>. Showing results for <Link href={`/search?q=${encodeURIComponent(corrected)}`} className="font-semibold text-lime-800 underline">{corrected}</Link>.</>
          ) : (
            <>Results for <strong>{q}</strong></>
          )}
        </p>
      )}

      {results && (
        <>
          <Section title="Topics" hits={results.topicHits} />
          <Section title="Calculators and tools" hits={results.toolHits} />
          <Section title="News" hits={results.newsHits} />
          <Section title="Tech Insights" hits={results.insightHits} />
          <Section title="Events" hits={results.eventHits} />
          <Section title="Atlas facilities" hits={results.facilityHits} />
        </>
      )}
    </div>
  )
}
