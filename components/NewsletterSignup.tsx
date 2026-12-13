'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { markNewsletterSubscribed } from '@/components/NewsletterPopup'

type Status = null | 'sending' | 'success' | 'error'

// Reads a signup source from the page URL (?src=linkedin or utm_source / utm_campaign),
// so links shared on LinkedIn or the "forwarded?" line in emails can be counted separately.
function sourceFromUrl(fallback: string): string {
  try {
    const q = new URLSearchParams(window.location.search)
    const raw = q.get('src') || (q.get('utm_campaign') === 'forward' ? 'forwarded-email' : q.get('utm_source')) || ''
    const clean = raw.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40)
    return clean || fallback
  } catch {
    return fallback
  }
}

export default function NewsletterSignup({
  source,
  variant = 'article',
  readUrlSource = false,
}: {
  source: string
  variant?: 'article' | 'page'
  readUrlSource?: boolean
}) {
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<Status>(null)
  const [message, setMessage] = useState('')
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    // Readers who already signed up in this browser do not see the in-article box again.
    if (variant !== 'article') return
    try {
      if (window.localStorage.getItem('hmi_nl_subscribed') === '1') setHidden(true)
    } catch {}
  }, [variant])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!consent) {
      setStatus('error')
      setMessage('Please tick the box to agree to the Privacy Policy.')
      return
    }
    setStatus('sending')
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source: readUrlSource ? sourceFromUrl(source) : source }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setStatus('success')
        setMessage(data.message || 'Almost done: check your inbox to confirm.')
        markNewsletterSubscribed()
      } else {
        setStatus('error')
        setMessage(data.error || 'Something went wrong. Please try again.')
      }
    } catch {
      setStatus('error')
      setMessage('Something went wrong. Please try again.')
    }
  }

  if (hidden) return null

  const page = variant === 'page'
  const id = `nl-${variant}-email`

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={`not-prose overflow-hidden rounded-2xl border border-[#2a3a57] bg-[#0f1a2e] text-gray-200 ${page ? 'p-6 sm:p-8' : 'my-8 p-5 sm:p-6'}`}
    >
      <div className="flex items-start gap-4">
        <div
          aria-hidden
          className="hidden h-14 w-14 flex-none flex-col items-center justify-center rounded-xl border-2 border-[#93D419] bg-[#0b1220] sm:flex"
        >
          <span className="text-[9px] leading-none text-gray-400">weekly</span>
          <span className="text-xl font-extrabold leading-tight text-white">Hm</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold tracking-[2px] text-[#93D419]">WEEKLY BRIEF · FREE</div>
          <h2 id={`${id}-title`} className={`mt-1 font-bold leading-tight text-white ${page ? 'text-2xl sm:text-3xl' : 'text-xl'}`}>
            {page ? 'The week in hydrometallurgy, every Monday' : 'Liked this? Get the week in hydromet every Monday'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-gray-300">
            Battery recycling, rare earths, SX and leaching news in five minutes, plus a HydroCore puzzle for process engineers.
          </p>
        </div>
      </div>

      {status === 'success' ? (
        <div className="mt-5 rounded-xl border border-[#93D419]/40 bg-[#93D419]/10 px-4 py-3 text-sm text-[#d9f5a6]" role="status">
          {message}
        </div>
      ) : (
        <form onSubmit={submit} className="mt-5" noValidate>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-2">
            <label htmlFor={id} className="sr-only">Email address</label>
            <input
              id={id}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoComplete="email"
              className="h-12 min-w-0 flex-1 rounded-xl border border-[#2a3a57] bg-[#0b1220] px-4 text-base text-white placeholder-gray-500 focus:border-[#93D419] focus:outline-none focus:ring-1 focus:ring-[#93D419]"
            />
            <button
              type="submit"
              disabled={status === 'sending'}
              className="h-12 rounded-xl bg-[#93D419] px-6 font-bold text-[#0b1220] transition-colors hover:bg-[#a6e22c] disabled:opacity-60"
            >
              {status === 'sending' ? 'Sending…' : 'Subscribe'}
            </button>
          </div>
          <label className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-gray-400">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-600 bg-gray-800 accent-[#93D419]"
            />
            <span>
              I agree to the{' '}
              <Link href="/privacy" className="text-[#93D419] underline hover:text-[#b5ec4a]">Privacy Policy</Link>{' '}
              and to receive the newsletter. Unsubscribe in one click.
            </span>
          </label>
          {status === 'error' && <p className="mt-2 text-xs text-red-400" role="alert">{message}</p>}
          {!page && (
            <p className="mt-3 text-xs text-gray-400">
              <Link href="/newsletter" className="text-gray-300 underline-offset-2 hover:text-[#93D419] hover:underline">
                See what&apos;s inside →
              </Link>
            </p>
          )}
        </form>
      )}
    </section>
  )
}
