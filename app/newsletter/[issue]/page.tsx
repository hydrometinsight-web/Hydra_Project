import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { textToHtml } from '@/lib/email'
import NewsletterSignup from '@/components/NewsletterSignup'

export const revalidate = 600

// Issue numbers follow the order in which campaigns were sent (#1 = first sent).
async function getIssue(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > 10000) return null
  try {
    const rows = await prisma.newsletterCampaign.findMany({
      where: { status: 'sent', sentAt: { not: null } },
      orderBy: { sentAt: 'asc' },
      skip: n - 1,
      take: 1,
      select: { subject: true, content: true, htmlContent: true, sentAt: true },
    })
    return rows[0] || null
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: { params: { issue: string } }): Promise<Metadata> {
  const issue = await getIssue(Number(params.issue))
  if (!issue) return { title: 'Newsletter issue not found', robots: { index: false } }
  const title = `Issue #${params.issue}: ${issue.subject}`
  return {
    title,
    description: 'The HydroMetInsight weekly brief on hydrometallurgy, battery recycling, rare earths and critical minerals.',
    alternates: { canonical: `/newsletter/${params.issue}` },
    openGraph: { title, url: `/newsletter/${params.issue}` },
  }
}

export default async function IssuePage({ params }: { params: { issue: string } }) {
  const n = Number(params.issue)
  const issue = await getIssue(n)
  if (!issue) notFound()
  const html = issue.htmlContent?.trim() ? issue.htmlContent : textToHtml(issue.content)
  const date = issue.sentAt
    ? new Date(issue.sentAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase()
    : ''

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <p className="mb-4 text-sm">
        <Link href="/newsletter" className="text-lime-700 hover:underline">← All issues</Link>
      </p>
      <div className="mx-auto max-w-[600px] overflow-hidden rounded-xl bg-white shadow-md">
        <div className="bg-[#0b0f14] px-7 pb-4 pt-5">
          <div className="text-xl font-bold text-white">
            HydroMet<span className="text-lime-400">Insight</span>
          </div>
          <div className="mt-1.5 text-xs tracking-wide text-gray-400">
            WEEKLY BRIEF · ISSUE #{n}
            {date ? ` · ${date}` : ''}
          </div>
        </div>
        <div className="h-1 bg-gradient-to-r from-lime-500 via-blue-500 to-amber-600" />
        {/* Campaign HTML was sanitised when the campaign was saved. */}
        <div className="px-7 pb-4 pt-6 text-[15px] leading-relaxed text-gray-900" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <div className="mx-auto mt-8 max-w-[600px]">
        <NewsletterSignup source="issue-page" variant="page" readUrlSource />
      </div>
    </div>
  )
}
