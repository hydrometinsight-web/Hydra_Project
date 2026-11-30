import type { Metadata } from 'next'

const title = 'Molecular Weight Calculator'
const description =
  'Calculate the molar mass of chemical compounds used in hydrometallurgy and battery materials, from metal sulfates to leach reagents.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/calculator/molecular-weight' },
  openGraph: { title: `${title} | HydroMetInsight`, description, url: '/calculator/molecular-weight' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
