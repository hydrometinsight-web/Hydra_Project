import { SITE_URL, SITE_NAME } from '@/lib/site'
import { publishedNews, xmlEscape } from '@/lib/feeds'

export const revalidate = 600

// Google News sitemap: only articles from the last 48 hours, at most 1,000
export async function GET() {
  const since = new Date(Date.now() - 48 * 60 * 60 * 1000)
  const news = await publishedNews({ since, take: 1000 })

  const urls = news
    .map(
      (n) => `  <url>
    <loc>${SITE_URL}/haber/${n.slug}</loc>
    <news:news>
      <news:publication>
        <news:name>${xmlEscape(SITE_NAME)}</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${n.createdAt.toISOString()}</news:publication_date>
      <news:title>${xmlEscape(n.title)}</news:title>
    </news:news>
  </url>`
    )
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls}
</urlset>
`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1800',
    },
  })
}
