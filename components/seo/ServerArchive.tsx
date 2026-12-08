import Link from 'next/link'
import { format } from 'date-fns'
import { enUS } from 'date-fns/locale'
import { prisma } from '@/lib/prisma'

// Server-rendered list shown while the interactive archive loads. Search engines and the
// AdSense reviewer read this version, so the archive pages are never empty in the HTML.

type Item = { href: string; title: string; excerpt: string | null; date: Date; meta?: string }

const strip = (s: string | null | undefined, n = 220) => {
  if (!s) return null
  const t = s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t
}

async function load(kind: 'news' | 'techinsight' | 'events'): Promise<Item[]> {
  try {
    if (kind === 'news') {
      const rows = await prisma.news.findMany({
        where: { published: true },
        orderBy: { createdAt: 'desc' },
        take: 24,
        select: { slug: true, title: true, excerpt: true, content: true, createdAt: true, category: { select: { name: true } } },
      })
      return rows.map((r) => ({ href: `/haber/${r.slug}`, title: r.title, excerpt: r.excerpt || strip(r.content), date: r.createdAt, meta: r.category?.name }))
    }
    if (kind === 'techinsight') {
      const rows = await prisma.techInsight.findMany({
        where: { published: true },
        orderBy: { createdAt: 'desc' },
        take: 24,
        select: { slug: true, title: true, excerpt: true, content: true, createdAt: true },
      })
      return rows.map((r) => ({ href: `/techinsight/${r.slug}`, title: r.title, excerpt: r.excerpt || strip(r.content), date: r.createdAt }))
    }
    const rows = await prisma.event.findMany({
      where: { published: true, OR: [{ endDate: { gte: new Date() } }, { startDate: { gte: new Date() } }] },
      orderBy: { startDate: 'asc' },
      take: 40,
      select: { slug: true, title: true, description: true, location: true, startDate: true },
    })
    return rows.map((r) => ({ href: `/event/${r.slug}`, title: r.title, excerpt: strip(r.description, 180), date: r.startDate, meta: r.location }))
  } catch {
    return []
  }
}

export default async function ServerArchive({
  kind,
  heading,
  intro,
}: {
  kind: 'news' | 'techinsight' | 'events'
  heading: string
  intro: string
}) {
  const items = await load(kind)
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-12 py-8 max-w-7xl mx-auto">
      <h1 className="text-4xl font-bold text-gray-900">{heading}</h1>
      <p className="mt-3 max-w-3xl text-gray-600 leading-relaxed">{intro}</p>
      <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {items.map((it) => (
          <li key={it.href} className="rounded-lg border border-gray-200 bg-white p-5">
            <div className="text-xs font-medium uppercase tracking-wide text-gray-500">
              {format(it.date, 'd MMM yyyy', { locale: enUS })}
              {it.meta ? ` · ${it.meta}` : ''}
            </div>
            <h2 className="mt-1 text-lg font-bold text-gray-900">
              <Link href={it.href} className="hover:underline">
                {it.title}
              </Link>
            </h2>
            {it.excerpt && <p className="mt-2 text-sm text-gray-600">{it.excerpt}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}
