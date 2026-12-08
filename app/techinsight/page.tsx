import { Suspense } from 'react'
import ServerArchive from '@/components/seo/ServerArchive'
import TechInsightPageInner from './TechinsightClient'

export const revalidate = 300

// The interactive archive reads the URL on the client; until it loads, the server list is shown.
export default function TechInsightPage() {
  return (
    <Suspense
      fallback={
        <ServerArchive
          kind="techinsight"
          heading={'TechInsight: Technical Articles on Hydrometallurgy'}
          intro={'Longer technical articles on leaching, solvent extraction, ion exchange, precipitation and electrowinning, written for engineers who design and run these plants. Each piece explains the chemistry, the equipment and the trade-offs, with worked numbers where they help.'}
        />
      }
    >
      <TechInsightPageInner />
    </Suspense>
  )
}
