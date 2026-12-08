import { Suspense } from 'react'
import ServerArchive from '@/components/seo/ServerArchive'
import EventsPageInner from './EventsClient'

export const revalidate = 300

// The interactive archive reads the URL on the client; until it loads, the server list is shown.
export default function EventsPage() {
  return (
    <Suspense
      fallback={
        <ServerArchive
          kind="events"
          heading={'Hydrometallurgy, Battery Recycling and Critical Metals Events'}
          intro={'Upcoming conferences, trade shows and courses for hydrometallurgy, battery recycling, lithium and rare earths, with dates, venues and links to the organisers. The list is checked against organiser websites and updated when dates change.'}
        />
      }
    >
      <EventsPageInner />
    </Suspense>
  )
}
