import type { Metadata } from 'next'
import ToolSchema from '@/components/seo/ToolSchema'

const title = 'Unit Converter for Process Engineering'
const description =
  'Convert units for concentration, flow, pressure, temperature and mass used in hydrometallurgical and chemical process calculations.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/calculator/unit-converter' },
  openGraph: { title: `${title} | HydroMetInsight`, description, url: '/calculator/unit-converter' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ToolSchema name={title} description={description} path="/calculator/unit-converter" />
      {children}
    </>
  )
}
