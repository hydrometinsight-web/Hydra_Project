import type { Metadata } from 'next'
import ToolSchema from '@/components/seo/ToolSchema'

const title = 'Battery Recycling Acid Consumption Calculator'
const description =
  'Estimate sulfuric acid consumption for leaching black mass in hydrometallurgical lithium-ion battery recycling.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/calculator/battery-recycling-acid' },
  openGraph: { title: `${title} | HydroMetInsight`, description, url: '/calculator/battery-recycling-acid' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ToolSchema name={title} description={description} path="/calculator/battery-recycling-acid" />
      {children}
    </>
  )
}
