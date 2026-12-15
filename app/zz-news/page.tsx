import { prisma } from '@/lib/prisma'
import AllNews, { type AllNewsVariant } from '@/components/home/AllNews'

export const dynamic = 'force-dynamic'
export const metadata = { robots: { index: false, follow: false } }

/** Temporary preview of homepage "All News" layouts. Not linked anywhere. */
export default async function P({ searchParams }: { searchParams: { v?: string } }) {
  const v = (['A', 'B', 'C', 'D'].includes(searchParams.v || '') ? searchParams.v : 'A') as AllNewsVariant
  const news = await prisma.news.findMany({ where: { published: true }, include: { category: true }, orderBy: { createdAt: 'desc' } })
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 xl:px-12" id="cap">
      <AllNews news={news.slice(8) as never} variant={v} />
    </div>
  )
}
