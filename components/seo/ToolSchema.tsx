import StructuredData from '@/components/StructuredData'
import { SITE_NAME, SITE_URL } from '@/lib/site'

/** schema.org data for a free calculator page: what it is, and where it sits on the site */
export default function ToolSchema({ name, description, path }: { name: string; description: string; path: string }) {
  const url = `${SITE_URL}${path}`
  return (
    <StructuredData
      data={{
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebApplication',
            name,
            description,
            url,
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'Any',
            browserRequirements: 'Requires JavaScript',
            isAccessibleForFree: true,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
              { '@type': 'ListItem', position: 2, name: 'Calculations', item: `${SITE_URL}/calculations` },
              { '@type': 'ListItem', position: 3, name, item: url },
            ],
          },
        ],
      }}
    />
  )
}
