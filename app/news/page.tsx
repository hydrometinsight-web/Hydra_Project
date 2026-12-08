import { Suspense } from 'react'
import ServerArchive from '@/components/seo/ServerArchive'
import NewsPageInner from './NewsClient'

export const revalidate = 300

// The interactive archive reads the URL on the client; until it loads, the server list is shown.
export default function NewsPage() {
  return (
    <Suspense
      fallback={
        <ServerArchive
          kind="news"
          heading={'Hydrometallurgy and Critical Metals News'}
          intro={'Daily coverage of hydrometallurgy, battery recycling, black mass, lithium, nickel, cobalt and rare earths. Each article summarises what happened, why it matters for process engineers and investors, and links to the primary sources: company releases, regulatory filings and technical papers.'}
        />
      }
    >
      <NewsPageInner />
    </Suspense>
  )
}
