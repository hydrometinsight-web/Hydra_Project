import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Unsubscribed', robots: { index: false, follow: false } }

export default function Page({ searchParams }: { searchParams: { status?: string } }) {
  const bad = searchParams.status === 'invalid' || searchParams.status === 'error'
  return (
    <main className="min-h-[60vh] flex items-center justify-center px-4 py-20">
      <div className="max-w-lg text-center">
        <div className="text-5xl mb-4" aria-hidden>{bad ? '🔍' : '👋'}</div>
        <h1 className="text-2xl font-semibold mb-3">{bad ? 'We could not find this subscription' : 'Filtered out. No hard feelings.'}</h1>
        <p className="text-gray-600 mb-6">
          {bad
            ? 'The link may be out of date. Write to hello@hydrometinsight.com and we will remove your address by hand.'
            : 'You will not receive further newsletter emails from HydroMetInsight. If you miss the concentrate, you can sign up again any time from the site footer.'}
        </p>
        <Link href="/" className="text-lime-700 font-medium hover:underline">Back to HydroMetInsight</Link>
      </div>
    </main>
  )
}
