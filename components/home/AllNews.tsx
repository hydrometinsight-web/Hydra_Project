'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import ImagePlaceholder from '../ImagePlaceholder'

type N = { id: string; slug: string; title: string; excerpt?: string | null; imageUrl?: string | null; createdAt: string | Date; publishAt?: string | Date | null; category?: { name: string } | null }
export type AllNewsVariant = 'A' | 'B' | 'C' | 'D'

/** Layout the live homepage uses. */
export const LIVE_ALL_NEWS: AllNewsVariant = 'B'

const when = (n: N) => new Date(n.publishAt || n.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

function Thumb({ n, className, sizes }: { n: N; className: string; sizes: string }) {
  return (
    <div className={`relative overflow-hidden bg-gray-100 ${className}`}>
      {n.imageUrl ? <Image src={n.imageUrl} alt="" fill sizes={sizes} className="object-cover transition-transform duration-300 group-hover:scale-105" /> : <ImagePlaceholder />}
    </div>
  )
}
const Meta = ({ n }: { n: N }) => (
  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
    {n.category?.name && <span className="text-lime-700">{n.category.name}</span>}
    {n.category?.name && <span aria-hidden="true">·</span>}
    <span className="font-normal normal-case tracking-normal">{when(n)}</span>
  </div>
)
const Header = () => (
  <div className="mb-4 flex items-center gap-4">
    <h2 className="text-2xl font-bold text-gray-900 lg:text-3xl">All News</h2>
    <div className="flex-1 border-b border-gray-300" />
    <Link href="/news" className="text-sm font-medium text-gray-600 transition-colors hover:text-lime-700">View All →</Link>
  </div>
)
function More({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  if (shown >= total) return <div className="mt-5 text-center"><Link href="/news" className="text-sm font-semibold text-gray-700 hover:text-lime-700">Browse the news archive →</Link></div>
  return (
    <div className="mt-5 flex justify-center gap-3">
      <button type="button" onClick={onMore} className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-black">Load more news</button>
      <Link href="/news" className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:border-gray-400">All news →</Link>
    </div>
  )
}

export default function AllNews({ news, variant = LIVE_ALL_NEWS }: { news: N[]; variant?: AllNewsVariant }) {
  const step = variant === 'B' ? 12 : variant === 'C' ? 9 : 12
  const [count, setCount] = useState(step)
  const [cat, setCat] = useState<string>('All')
  const cats = useMemo(() => {
    const c = new Map<string, number>()
    news.forEach((n) => n.category?.name && c.set(n.category.name, (c.get(n.category.name) || 0) + 1))
    return ['All', ...Array.from(c.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k)]
  }, [news])
  if (news.length === 0) return null

  // A: compact four-across cards, no excerpt, three rows, "load more"
  if (variant === 'A') {
    const list = news.slice(0, count)
    return (
      <section className="mb-6">
        <Header />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((n) => (
            <Link key={n.id} href={`/haber/${n.slug}`} className="group block h-full">
              <article className="flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-lg">
                <Thumb n={n} className="h-36 w-full" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 300px" />
                <div className="flex flex-1 flex-col gap-1.5 p-3.5">
                  <Meta n={n} />
                  <h3 className="line-clamp-3 text-[15px] font-semibold leading-snug text-gray-900 group-hover:text-lime-800">{n.title}</h3>
                </div>
              </article>
            </Link>
          ))}
        </div>
        <More shown={list.length} total={news.length} onMore={() => setCount((c) => c + step)} />
      </section>
    )
  }

  // B: dense two-column headline list with small thumbnails
  if (variant === 'B') {
    const list = news.slice(0, count)
    return (
      <section className="mb-6">
        <Header />
        <div className="grid gap-x-8 rounded-xl border border-gray-200 bg-white px-4 shadow-sm md:grid-cols-2">
          {list.map((n) => (
            <Link key={n.id} href={`/haber/${n.slug}`} className="group flex items-center gap-4 border-b border-gray-100 py-3">
              <Thumb n={n} className="h-[68px] w-[120px] shrink-0 rounded-lg" sizes="120px" />
              <div className="min-w-0">
                <Meta n={n} />
                <h3 className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug text-gray-900 group-hover:text-lime-800">{n.title}</h3>
              </div>
            </Link>
          ))}
        </div>
        <More shown={list.length} total={news.length} onMore={() => setCount((c) => c + step)} />
      </section>
    )
  }

  // C: three lead cards, then a headline grid in three columns
  if (variant === 'C') {
    const lead = news.slice(0, 3)
    const rest = news.slice(3, 3 + count)
    return (
      <section className="mb-6">
        <Header />
        <div className="grid gap-4 md:grid-cols-3">
          {lead.map((n) => (
            <Link key={n.id} href={`/haber/${n.slug}`} className="group block">
              <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-lg">
                <Thumb n={n} className="h-44 w-full" sizes="(max-width: 768px) 100vw, 400px" />
                <div className="p-4">
                  <Meta n={n} />
                  <h3 className="mt-1 line-clamp-2 text-lg font-semibold leading-snug text-gray-900 group-hover:text-lime-800">{n.title}</h3>
                  {n.excerpt && <p className="mt-1 line-clamp-2 text-sm text-gray-600">{n.excerpt}</p>}
                </div>
              </article>
            </Link>
          ))}
        </div>
        <div className="mt-4 grid gap-x-6 rounded-xl border border-gray-200 bg-white px-4 py-1 shadow-sm md:grid-cols-3">
          {rest.map((n) => (
            <Link key={n.id} href={`/haber/${n.slug}`} className="group flex items-start gap-3 border-b border-gray-100 py-3">
              <Thumb n={n} className="h-14 w-20 shrink-0 rounded-md" sizes="80px" />
              <div className="min-w-0">
                <Meta n={n} />
                <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-gray-900 group-hover:text-lime-800">{n.title}</h3>
              </div>
            </Link>
          ))}
        </div>
        <More shown={3 + rest.length} total={news.length} onMore={() => setCount((c) => c + step)} />
      </section>
    )
  }

  // D: category tabs over compact cards
  const filtered = cat === 'All' ? news : news.filter((n) => n.category?.name === cat)
  const list = filtered.slice(0, count)
  return (
    <section className="mb-6">
      <Header />
      <div role="tablist" aria-label="News categories" className="mb-4 flex flex-wrap gap-2">
        {cats.map((c) => (
          <button key={c} type="button" role="tab" aria-selected={cat === c} onClick={() => { setCat(c); setCount(step) }}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${cat === c ? 'bg-gray-900 text-white' : 'border border-gray-300 bg-white text-gray-700 hover:border-gray-400'}`}>
            {c}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {list.map((n) => (
          <Link key={n.id} href={`/haber/${n.slug}`} className="group block h-full">
            <article className="flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-lg">
              <Thumb n={n} className="h-32 w-full" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 300px" />
              <div className="flex flex-1 flex-col gap-1.5 p-3.5">
                <span className="text-[11px] text-gray-500">{when(n)}</span>
                <h3 className="line-clamp-3 text-[15px] font-semibold leading-snug text-gray-900 group-hover:text-lime-800">{n.title}</h3>
              </div>
            </article>
          </Link>
        ))}
      </div>
      <More shown={list.length} total={filtered.length} onMore={() => setCount((c) => c + step)} />
    </section>
  )
}
