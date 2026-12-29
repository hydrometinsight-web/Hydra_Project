'use client'

import { useState } from 'react'

type Props = {
  source?: string
  dark?: boolean
  withDetails?: boolean
  buttonLabel?: string
}

const ROLES = ['Process / metallurgical engineer', 'Plant operations', 'Consultant / EPCM', 'Researcher / academic', 'Student', 'Other']

export default function WaitlistForm({ source = 'hydrocore-page', dark = true, withDetails = false, buttonLabel = 'Get early access' }: Props) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('')
  const [interest, setInterest] = useState('')
  const [website, setWebsite] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setState('sending')
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role, interest, website, source, product: 'hydrocore' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Something went wrong.')
      setState('done')
      setMessage(data.message || "You're on the list.")
    } catch (err) {
      setState('error')
      setMessage(err instanceof Error ? err.message : 'Something went wrong.')
    }
  }

  const input = dark
    ? 'bg-[#111b2e] border-slate-700 text-white placeholder:text-slate-400 focus:border-[#93D419]'
    : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-500 focus:border-lime-600'

  if (state === 'done') {
    return (
      <p role="status" className={`rounded-xl px-5 py-4 text-base font-medium ${dark ? 'bg-[#93D419]/15 text-[#c8f26a]' : 'bg-lime-50 text-lime-800'}`}>
        ✓ {message}
      </p>
    )
  }

  return (
    <form onSubmit={submit} className="w-full">
      <div className="flex flex-col sm:flex-row gap-3">
        <label htmlFor={`wl-email-${source}`} className="sr-only">Work email</label>
        <input
          id={`wl-email-${source}`}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Work email"
          className={`h-12 shrink-0 rounded-xl sm:min-w-0 sm:flex-1 sm:shrink border px-4 text-base outline-none transition-colors ${input}`}
        />
        <button
          type="submit"
          disabled={state === 'sending'}
          className="h-12 shrink-0 whitespace-nowrap rounded-xl bg-[#93D419] px-6 text-base font-extrabold text-[#0b1220] transition hover:bg-[#a6e03a] disabled:opacity-60"
        >
          {state === 'sending' ? 'Joining…' : buttonLabel}
        </button>
      </div>
      {withDetails && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`wl-role-${source}`} className="sr-only">Your role</label>
            <select
              id={`wl-role-${source}`}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className={`h-11 w-full rounded-xl border px-3 text-sm outline-none ${input}`}
            >
              <option value="">Your role (optional)</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`wl-int-${source}`} className="sr-only">Circuit you would model first</label>
            <input
              id={`wl-int-${source}`}
              value={interest}
              onChange={(e) => setInterest(e.target.value)}
              placeholder="Circuit you'd model first (optional)"
              className={`h-11 w-full rounded-xl border px-3 text-sm outline-none ${input}`}
            />
          </div>
        </div>
      )}
      {/* Honeypot field, hidden from people */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>
      {state === 'error' && (
        <p role="alert" className={`mt-3 text-sm ${dark ? 'text-red-300' : 'text-red-700'}`}>{message}</p>
      )}
      <p className={`mt-3 text-xs ${dark ? 'text-slate-400' : 'text-gray-500'}`}>
        We&apos;ll only use your email to tell you when HydroCore opens. See our{' '}
        <a href="/privacy" className="underline hover:text-[#93D419]">privacy policy</a>.
      </p>
    </form>
  )
}
