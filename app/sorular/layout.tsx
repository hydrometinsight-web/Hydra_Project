import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Questions',
  description:
    'Questions and answers on hydrometallurgy, battery recycling and critical metals from the HydroMetInsight community.',
  alternates: { canonical: '/sorular' },
  // The page only holds a contact form for now, so keep it out of the index until it has real Q&A content
  robots: { index: false, follow: true },
  openGraph: { title: 'Questions | HydroMetInsight', description: 'Questions and answers on hydrometallurgy, battery recycling and critical metals from the HydroMetInsight community.', url: '/sorular' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
