'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'

const DISMISS_KEY = 'hmi_nl_dismissed_until'
const SUB_KEY = 'hmi_nl_subscribed'
const DISMISS_DAYS = 14
const DELAY_MS = 25_000
const SCROLL_RATIO = 0.5

function store(key: string, value?: string): string | null {
  try {
    if (value === undefined) return window.localStorage.getItem(key)
    window.localStorage.setItem(key, value)
  } catch {}
  return null
}

export function markNewsletterSubscribed() {
  store(SUB_KEY, '1')
}

function shouldShow(): boolean {
  if (store(SUB_KEY) === '1') return false
  const until = Number(store(DISMISS_KEY) || 0)
  return !(until && Date.now() < until)
}

type Status = null | 'sending' | 'success' | 'error'

export default function NewsletterPopup() {
  const [open, setOpen] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<Status>(null)
  const [message, setMessage] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const fired = useRef(false)

  useEffect(() => {
    if (!shouldShow()) return
    const mq = window.matchMedia('(max-width: 767px)')
    setMobile(mq.matches)
    const onMq = (e: MediaQueryListEvent) => setMobile(e.matches)
    mq.addEventListener?.('change', onMq)

    // Do not open over an in-page signup box the reader can already see (e.g. the one after each article).
    const inlineVisible = () =>
      Array.from(document.querySelectorAll('[data-nl-inline]')).some((el) => {
        const r = el.getBoundingClientRect()
        return r.bottom > 0 && r.top < window.innerHeight
      })
    const fire = () => {
      if (fired.current || !shouldShow() || inlineVisible()) return
      fired.current = true
      setOpen(true)
      cleanup()
    }
    const onScroll = () => {
      const doc = document.documentElement
      const seen = window.scrollY + window.innerHeight
      if (window.scrollY > 300 && doc.scrollHeight > 0 && seen / doc.scrollHeight >= SCROLL_RATIO) fire()
    }
    const timer = window.setTimeout(fire, DELAY_MS)
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    function cleanup() {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
    }
    return () => {
      cleanup()
      mq.removeEventListener?.('change', onMq)
    }
  }, [])

  const close = useCallback(() => {
    setOpen(false)
    if (status !== 'success') store(DISMISS_KEY, String(Date.now() + DISMISS_DAYS * 86_400_000))
  }, [status])

  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 250)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, close])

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
        body: JSON.stringify({ email, source: 'popup' }),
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

  if (!open) return null

  const form =
    status === 'success' ? (
      <div className="mt-5 rounded-xl border border-[#93D419]/40 bg-[#93D419]/10 px-4 py-3 text-sm text-[#d9f5a6]" role="status">
        {message}
      </div>
    ) : (
      <form onSubmit={submit} className="mt-5" noValidate>
        <div className={mobile ? 'flex flex-col gap-2.5' : 'flex gap-2'}>
          <label htmlFor="nl-popup-email" className="sr-only">Email address</label>
          <input
            ref={inputRef}
            id="nl-popup-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            autoComplete="email"
            className={`h-12 min-w-0 ${mobile ? 'w-full' : 'flex-1'} rounded-xl border border-[#2a3a57] bg-[#0b1220] px-4 text-base text-white placeholder-gray-500 focus:border-[#93D419] focus:outline-none focus:ring-1 focus:ring-[#93D419]`}
          />
          <button
            type="submit"
            disabled={status === 'sending'}
            className="h-12 rounded-xl bg-[#93D419] px-5 font-bold text-[#0b1220] transition-colors hover:bg-[#a6e22c] disabled:opacity-60"
          >
            {status === 'sending' ? 'Sending…' : mobile ? 'Distil me in' : 'Subscribe'}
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
      </form>
    )

  const closeBtn = (
    <button
      type="button"
      onClick={close}
      aria-label="Close newsletter sign-up"
      className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-2xl leading-none text-gray-400 hover:bg-white/5 hover:text-white"
    >
      ×
    </button>
  )

  return (
    <>
      <style>{`
        @keyframes hmiFlip{0%,70%,100%{transform:rotateY(0)}80%{transform:rotateY(180deg)}90%{transform:rotateY(360deg)}}
        @keyframes hmiRise{0%{transform:translateY(0);opacity:0}15%{opacity:1}100%{transform:translateY(-50px);opacity:0}}
        @keyframes hmiIn{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
        @keyframes hmiFade{from{opacity:0}to{opacity:1}}
        .hmi-tile{animation:hmiFlip 6s ease-in-out infinite}
        .hmi-bub{position:absolute;border-radius:50%;background:#93D419;animation:hmiRise 2.6s ease-in infinite}
        .hmi-in{animation:hmiIn .35s ease-out both}
        .hmi-fade{animation:hmiFade .25s ease-out both}
        @media (prefers-reduced-motion: reduce){.hmi-tile,.hmi-bub,.hmi-in,.hmi-fade{animation:none}}
      `}</style>

      {mobile ? (
        <div
          role="dialog"
          aria-labelledby="nl-popup-title"
          className="hmi-in fixed inset-x-0 bottom-0 z-[60] rounded-t-[22px] border-t border-[#2a3a57] bg-[#0f1a2e] px-5 pb-7 pt-3 text-gray-200 shadow-[0_-20px_50px_rgba(0,0,0,.55)]"
        >
          <div className="mx-auto mb-3.5 h-1 w-10 rounded bg-[#2a3a57]" aria-hidden />
          {closeBtn}
          <div className="flex items-center gap-3.5 pr-8">
            <div aria-hidden className="relative h-16 w-12 flex-none">
              <div className="absolute left-[17px] top-0 h-[22px] w-[14px] rounded-t-[3px] border-2 border-b-0 border-slate-300" />
              <div className="absolute left-0.5 top-5 h-[42px] w-11 overflow-hidden rounded-[50%_50%_46%_46%] border-2 border-slate-300">
                <div className="absolute inset-x-0 bottom-0 h-[22px] bg-[#93D419]" />
              </div>
              <span className="hmi-bub" style={{ left: 16, top: 34, width: 6, height: 6 }} />
              <span className="hmi-bub" style={{ left: 27, top: 38, width: 5, height: 5, animationDelay: '1s', background: '#38bdf8' }} />
            </div>
            <div>
              <div className="text-[11px] font-bold tracking-[2px] text-[#93D419]">WEEKLY DISTILLATE</div>
              <div id="nl-popup-title" className="mt-1 text-xl font-bold leading-tight text-white">The week in hydromet, concentrated.</div>
            </div>
          </div>
          {form}
        </div>
      ) : (
        <div className="hmi-fade fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(5,9,18,.72)] p-6" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="nl-popup-title"
            onClick={(e) => e.stopPropagation()}
            className="hmi-in relative flex w-full max-w-[720px] overflow-hidden rounded-3xl border border-[#2a3a57] bg-[#0f1a2e] text-gray-200 shadow-[0_30px_80px_rgba(0,0,0,.6)]"
          >
            {closeBtn}
            <div className="flex w-[250px] flex-none items-center justify-center border-r border-[#1f2a3d] bg-[#0b1220]" aria-hidden>
              <div className="hmi-tile relative h-[168px] w-[168px] rounded-[20px] border-[3px] border-[#93D419] bg-[#0f1a2e]">
                <div className="absolute left-4 top-3.5 text-lg text-gray-400">119</div>
                <div className="absolute right-4 top-3.5 text-[13px] font-semibold text-[#38bdf8]">weekly</div>
                <div className="absolute inset-x-0 top-11 text-center text-[64px] font-extrabold leading-none text-white">Hm</div>
                <div className="absolute inset-x-0 bottom-[18px] text-center text-sm text-gray-400">Hydrometium</div>
              </div>
            </div>
            <div className="flex-1 px-10 pb-8 pt-10">
              <div className="text-xs font-bold tracking-[3px] text-[#93D419]">THE NEWSLETTER</div>
              <h2 id="nl-popup-title" className="mt-2 text-[32px] font-bold leading-tight text-white">Join the table.</h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-gray-400">
                The element every process engineer is missing: one short email a week on hydrometallurgy, battery recycling and critical minerals.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {['Rare earths', 'Battery recycling', 'Ni · Co · Li', 'Atlas updates'].map((t) => (
                  <span key={t} className="rounded-full border border-[#2a3a57] px-3 py-1.5 text-[13px] text-gray-200">{t}</span>
                ))}
              </div>
              {form}
              {status !== 'success' && (
                <div className="mt-3 flex justify-between text-xs text-gray-500">
                  <span>3-minute read · once a week</span>
                  <button type="button" onClick={close} className="text-gray-400 underline-offset-2 hover:text-white hover:underline">Maybe later</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
