'use client'

import Link from 'next/link'
import { useEffect } from 'react'

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-20">
      <div className="max-w-lg text-center">
        <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-2xl border-[3px] border-[#93D419] bg-[#0f1a2e]" aria-hidden>
          <span className="text-4xl font-extrabold text-white">Er</span>
        </div>
        <h1 className="mt-6 text-2xl font-semibold text-gray-900">Something precipitated where it should not have</h1>
        <p className="mt-3 text-gray-600">
          This page hit an unexpected error. Try again, or head back to the latest news.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-[#93D419] px-6 py-3 font-semibold text-gray-900 transition-colors hover:bg-[#7fb315]"
          >
            Try again
          </button>
          <Link href="/" className="rounded-lg border border-gray-300 px-6 py-3 font-semibold text-gray-800 transition-colors hover:border-gray-400">
            Go to the homepage
          </Link>
        </div>
        {error.digest && <p className="mt-6 text-xs text-gray-400">Reference: {error.digest}</p>}
      </div>
    </main>
  )
}
