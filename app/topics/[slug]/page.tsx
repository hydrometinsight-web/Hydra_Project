import { SITE_URL, SITE_NAME } from '@/lib/site'
import { prisma } from '@/lib/prisma'
import { notFound, permanentRedirect } from 'next/navigation'
import { format } from 'date-fns'
import { enUS } from 'date-fns/locale'
import Image from 'next/image'
import Link from 'next/link'
import type { Metadata } from 'next'
import ImagePlaceholder from '@/components/ImagePlaceholder'
import TopicGuideSection, { topicFaqJsonLd } from '@/components/TopicGuideSection'
import { hubTopics, topicBySlug } from '@/lib/topics'

// Topic hubs, e.g. /topics/mining. Evergreen guide plus the latest matching articles.
export const revalidate = 600

const LIMIT = 18

export function generateStaticParams() {
  return hubTopics().map((t) => ({ slug: t.slug }))
}

async function getArticles(slug: string) {
  const topic = topicBySlug(slug)
  if (!topic || topic.kind !== 'hub') return []
  const or: any[] = []
  for (const k of topic.newsKeywords || []) {
    or.push({ title: { contains: k, mode: 'insensitive' } })
    or.push({ excerpt: { contains: k, mode: 'insensitive' } })
  }
  if (topic.categorySlugs?.length) or.push({ category: { slug: { in: topic.categorySlugs } } })
  if (or.length === 0) return []
  try {
    return await prisma.news.findMany({
      where: { published: true, OR: or },
      orderBy: { createdAt: 'desc' },
      take: LIMIT,
      select: { id: true, title: true, slug: true, excerpt: true, imageUrl: true, createdAt: true },
    })
  } catch {
    return []
  }
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const topic = topicBySlug(params.slug)
  if (!topic) return { title: 'Topic Not Found' }
  const url = `${SITE_URL}/topics/${topic.slug}`
  return {
    title: topic.metaTitle,
    description: topic.metaDescription,
    keywords: topic.keywords,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, title: `${topic.metaTitle} | ${SITE_NAME}`, description: topic.metaDescription },
    twitter: { card: 'summary', title: `${topic.metaTitle} | ${SITE_NAME}`, description: topic.metaDescription },
  }
}

export default async function TopicPage({ params }: { params: { slug: string } }) {
  const topic = topicBySlug(params.slug)
  if (!topic) notFound()
  if (topic.kind === 'category') permanentRedirect(`/category/${topic.slug}`)

  const news = await getArticles(topic.slug)
  const url = `${SITE_URL}/topics/${topic.slug}`
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: topic.h1,
      description: topic.metaDescription,
      url,
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL },
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: news.map((item, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${SITE_URL}/haber/${item.slug}`,
          name: item.title,
        })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'News', item: `${SITE_URL}/news` },
        { '@type': 'ListItem', position: 3, name: topic.name, item: url },
      ],
    },
    topicFaqJsonLd(topic),
  ]

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-12 py-8 max-w-7xl mx-auto">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav className="mb-4 text-sm text-gray-600" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-lime-700">Home</Link>
        <span className="mx-2">/</span>
        <Link href="/news" className="hover:text-lime-700">News</Link>
        <span className="mx-2">/</span>
        <span className="text-gray-900">{topic.name}</span>
      </nav>

      <header className="bg-white rounded-xl shadow-md p-6 mb-8">
        <h1 className="text-4xl font-bold text-gray-900 mb-3">{topic.h1}</h1>
        <p className="text-gray-600 text-lg max-w-4xl">{topic.intro[0]}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {topic.related.slice(0, 5).map((r) => (
            <Link
              key={r.href}
              href={r.href}
              className="rounded-full bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-200"
            >
              {r.label}
            </Link>
          ))}
        </div>
      </header>

      <h2 className="text-2xl font-bold text-gray-900 mb-4">Latest {topic.name.toLowerCase()} news</h2>
      {news.length === 0 ? (
        <div className="bg-white rounded-lg shadow-md p-8 text-center">
          <p className="text-gray-600">No articles yet. Browse all <Link href="/news" className="text-lime-700 underline">news</Link>.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {news.map((item) => (
            <Link key={item.id} href={`/haber/${item.slug}`} className="block h-full">
              <article className="h-full flex flex-col bg-white rounded-xl shadow-md overflow-hidden hover:shadow-xl transition-all duration-300 border border-gray-200">
                <div className="relative w-full h-48 flex-shrink-0">
                  {item.imageUrl ? (
                    <Image src={item.imageUrl} alt={item.title} fill className="object-cover" sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw" />
                  ) : (
                    <ImagePlaceholder />
                  )}
                </div>
                <div className="p-6 flex flex-col flex-grow">
                  <h3 className="text-xl font-semibold text-gray-900 mb-2 line-clamp-2 min-h-[3.5rem]">{item.title}</h3>
                  <p className="text-gray-600 text-sm mb-4 line-clamp-3 min-h-[3.75rem]">{item.excerpt || ''}</p>
                  <div className="mt-auto flex items-center justify-between text-xs text-gray-500">
                    <time dateTime={item.createdAt.toISOString()}>
                      {format(new Date(item.createdAt), 'MMMM d, yyyy', { locale: enUS })}
                    </time>
                    <span className="text-lime-700 font-medium">Read More →</span>
                  </div>
                </div>
              </article>
            </Link>
          ))}
        </div>
      )}

      <TopicGuideSection guide={topic} skipFirst />
    </div>
  )
}
