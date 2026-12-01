import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Newsletter confirmation | HydroMetInsight', robots: { index: false, follow: false } }

export default function Page({ searchParams }: { searchParams: { status?: string } }) {
  const bad = searchParams.status === 'invalid' || searchParams.status === 'error'
  return (
    <main className="min-h-[60vh] flex items-center justify-center px-4 py-20">
      <div className="max-w-lg text-center">
        <h1 className="text-2xl font-semibold mb-3">{bad ? 'This link is not valid' : 'You are subscribed'}</h1>
        <p className="text-gray-600 mb-6">
          {bad
            ? 'The confirmation link has expired or was already replaced by a newer one. Sign up again from the footer and use the latest email.'
            : 'Thanks for confirming. You will receive the HydroMetInsight newsletter on hydrometallurgy, battery recycling, rare earths and critical minerals.'}
        </p>
        <Link href="/" className="text-lime-700 font-medium hover:underline">Back to HydroMetInsight</Link>
      </div>
    </main>
  )
}
