import type { Metadata } from 'next'

const title = 'Become a Sponsor'
const description =
  'Sponsorship and partnership options on HydroMetInsight: reach engineers and decision-makers in hydrometallurgy, battery recycling and critical metals.'

export const metadata: Metadata = {
  // A sales page, not content: kept out of the index (AdSense reviews the indexed site).
  robots: { index: false, follow: true },
  title: { absolute: `${title} | HydroMetInsight` },
  description,
  alternates: { canonical: '/sponsor/become' },
  openGraph: { title: `${title} | HydroMetInsight`, description, url: '/sponsor/become' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
