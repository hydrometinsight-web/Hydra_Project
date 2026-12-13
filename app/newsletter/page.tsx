import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import NewsletterSignup from '@/components/NewsletterSignup'

export const revalidate = 600

const TITLE = 'Weekly Hydrometallurgy Newsletter'
const DESCRIPTION =
  'A free weekly brief on hydrometallurgy, battery recycling, rare earths and critical minerals: the week’s plant and project news in five minutes, every Monday.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/newsletter' },
  openGraph: { title: `${TITLE} | HydroMetInsight`, description: DESCRIPTION, url: '/newsletter' },
}

async function sentIssues() {
  try {
    const rows = await prisma.newsletterCampaign.findMany({
      where: { status: 'sent', sentAt: { not: null } },
      orderBy: { sentAt: 'asc' },
      select: { id: true, subject: true, sentAt: true },
    })
    return rows.map((r, i) => ({ ...r, issue: i + 1 })).reverse()
  } catch {
    return []
  }
}

const INSIDE: [string, string, string][] = [
  ['🔥', 'The big one', 'The story of the week, and what it means for plants and supply.'],
  ['⚡', 'Quick hits', 'Eight short items: new plants, studies, offtakes and policy, one line each.'],
  ['🧪', 'From HydroCore', 'Eh–pH diagrams, McCabe-Thiele staging and other tools from our flowsheet simulator.'],
  ['🧠', 'Puzzle of the week', 'A small process-chemistry question, with the answer at the end.'],
]

export default async function NewsletterPage() {
  const issues = await sentIssues()
  const fmt = (d: Date | null) =>
    d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
        <div>
          <p className="text-xs font-bold tracking-[2px] text-lime-700">HYDROMETINSIGHT NEWSLETTER</p>
          <h1 className="mt-2 text-4xl font-bold leading-tight text-gray-900 sm:text-5xl">
            The week in hydrometallurgy, in five minutes
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-gray-600">
            Every Monday: battery recycling, rare earths, lithium, nickel, cobalt and copper, written for process engineers
            and the people who fund their plants. Free, no spam, one click to leave.
          </p>

          <div className="mt-8">
            <NewsletterSignup source="newsletter-page" variant="page" readUrlSource />
          </div>

          <h2 className="mt-10 text-xl font-bold text-gray-900">What’s inside each issue</h2>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {INSIDE.map(([icon, title, text]) => (
              <li key={title} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="text-base font-semibold text-gray-900">
                  <span aria-hidden className="mr-1.5">{icon}</span>
                  {title}
                </div>
                <p className="mt-1 text-sm leading-relaxed text-gray-600">{text}</p>
              </li>
            ))}
          </ul>

          <h2 className="mt-10 text-xl font-bold text-gray-900">Past issues</h2>
          {issues.length ? (
            <ul className="mt-3 divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
              {issues.map((i) => (
                <li key={i.id}>
                  <Link href={`/newsletter/${i.issue}`} className="flex items-baseline gap-3 px-4 py-3 hover:bg-lime-50">
                    <span className="w-16 flex-none text-xs font-bold text-lime-700">#{i.issue}</span>
                    <span className="flex-1 text-sm font-medium text-gray-900">{i.subject}</span>
                    <span className="flex-none text-xs text-gray-500">{fmt(i.sentAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-gray-600">
              Issue #1 goes out on Monday. Sign up above and it lands in your inbox first.
            </p>
          )}
        </div>

        <aside className="lg:sticky lg:top-24">
          <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wider text-gray-500">A look at issue #1</p>
          <div className="relative mx-auto max-h-[720px] max-w-[505px] overflow-hidden rounded-2xl border border-gray-200 shadow-lg">
            <Image
              src="/newsletter/sample-issue.jpg"
              alt="Preview of the HydroMetInsight weekly newsletter"
              width={505}
              height={2097}
              className="h-auto w-full"
              priority
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-white to-transparent" />
          </div>
        </aside>
      </div>
    </div>
  )
}
