import type { Metadata } from 'next'
import ToolSchema from '@/components/seo/ToolSchema'

const title = 'Molecular Weight Calculator'
const searchTitle = `${title}: Molar Mass of Any Formula`
const description =
  'Free molecular weight calculator. Type any chemical formula, with hydrates and brackets, and see the molar mass in g/mol and the mass percent of each element.'

export const metadata: Metadata = {
  title: { absolute: searchTitle },
  description,
  alternates: { canonical: '/calculator/molecular-weight' },
  openGraph: { title: searchTitle, description, url: '/calculator/molecular-weight' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ToolSchema name={title} description={description} path="/calculator/molecular-weight" />
      {children}
    </>
  )
}
