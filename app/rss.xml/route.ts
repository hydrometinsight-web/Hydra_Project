import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, EDITORIAL_AUTHOR } from '@/lib/site'
import { publishedNews, xmlEscape, cdata } from '@/lib/feeds'

export const revalidate = 900

export async function GET() {
  const news = await publishedNews({ take: 50 })
  const lastBuild = news[0]?.updatedAt ?? new Date()

  const items = news
    .map((n) => {
      const url = `${SITE_URL}/haber/${n.slug}`
      const cats = [n.category?.name, ...n.tags.map((t) => t.tag.name)].filter(Boolean) as string[]
      const image = n.imageUrl
        ? `\n      <media:content url="${xmlEscape(n.imageUrl)}" medium="image" type="image/jpeg" width="1600" height="900" />`
        : ''
      return `    <item>
      <title>${cdata(n.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${n.createdAt.toUTCString()}</pubDate>
      <dc:creator>${cdata(EDITORIAL_AUTHOR.name)}</dc:creator>
${cats.map((c) => `      <category>${cdata(c)}</category>`).join('\n')}
      <description>${cdata(n.excerpt || '')}</description>${image}
    </item>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${xmlEscape(SITE_NAME)}</title>
    <link>${SITE_URL}</link>
    <description>${xmlEscape(SITE_DESCRIPTION)}</description>
    <language>en</language>
    <lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <image>
      <url>${SITE_URL}/logo-square.png</url>
      <title>${xmlEscape(SITE_NAME)}</title>
      <link>${SITE_URL}</link>
    </image>
${items}
  </channel>
</rss>
`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=3600',
    },
  })
}
