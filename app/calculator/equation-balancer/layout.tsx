import type { Metadata } from 'next'
import ToolSchema from '@/components/seo/ToolSchema'

const title = 'Chemical Equation Balancer'
const description =
  'Balance chemical equations online, including ionic and redox reactions with charges, hydrates and electrons. Shows the atom check and the mass and moles of every substance.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/calculator/equation-balancer' },
  openGraph: { title: `${title} | HydroMetInsight`, description, url: '/calculator/equation-balancer' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ToolSchema name={title} description={description} path="/calculator/equation-balancer" />
      {children}
    </>
  )
}
