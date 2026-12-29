'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useState } from 'react'

export default function Footer() {
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState<'success' | 'error' | null>(null)
  const [submitMessage, setSubmitMessage] = useState('')

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!consent) {
      setSubmitStatus('error')
      setSubmitMessage('Please accept the privacy policy to subscribe.')
      return
    }

    setIsSubmitting(true)
    setSubmitStatus(null)

    try {
      const response = await fetch('/api/newsletter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, source: 'footer' }),
      })

      const data = await response.json()

      if (response.ok) {
        setSubmitStatus('success')
        try { window.localStorage.setItem('hmi_nl_subscribed', '1') } catch {}
        setSubmitMessage(data.message || 'Successfully subscribed to newsletter!')
        setEmail('')
        setConsent(false)
      } else {
        setSubmitStatus('error')
        setSubmitMessage(data.error || 'Failed to subscribe. Please try again.')
      }
    } catch (error) {
      setSubmitStatus('error')
      setSubmitMessage('An error occurred. Please try again later.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }
  const sec = 'text-[12px] tracking-wide text-[#93D419]'
  const topics: [string, string, string][] = [
    ['rare-earths', 'Rare Earths', 'REE'],
    ['battery-recycling', 'Battery Recycling', 'BR'],
    ['hydrometallurgy', 'Hydrometallurgy', 'HM'],
    ['solvent-extraction', 'Solvent Extraction', 'SX'],
    ['lithium', 'Lithium', 'Li'],
    ['base-metals', 'Base Metals', 'Cu Ni Zn'],
    ['markets-policy', 'Markets and Policy', 'MP'],
    ['/topics/mining', 'Mining & Processing', 'MIN'],
    ['/topics/black-mass', 'Black Mass', 'BM'],
    ['/topics/critical-minerals', 'Critical Minerals', 'CRM'],
  ]
  const links: [string, string][] = [
    ['/', 'Home'], ['/news', 'News'], ['/techinsight', 'Tech Insights'], ['/atlas', 'Atlas'], ['/events', 'Events'], ['/newsletter', 'Newsletter'],
    ['/calculations', 'Calculations'], ['/glossary', 'Glossary'], ['/sponsor', 'Sponsors'], ['/about', 'About'], ['/editorial', 'Editorial'], ['/contact', 'Contact Us'], ['/rss.xml', 'RSS feed'],
  ]
  const socials: [string, string, string][] = [
    ['https://www.linkedin.com/company/hydrometinsight', 'LinkedIn', 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z'],
    ['https://x.com/hydrometinsight', 'X (Twitter)', 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z'],
    ['https://www.instagram.com/hydrometinsight/', 'Instagram', 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z'],
    ['https://www.youtube.com/@hydrometinsight', 'YouTube', 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z'],
  ]

  return (
    <footer className="mt-auto bg-[#0b1220] text-gray-200">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded border border-[#2a3a57]">
          <div className="flex flex-col gap-1 border-b border-[#2a3a57] px-5 py-3 text-xs text-gray-400 sm:flex-row sm:items-center sm:justify-between" style={mono}>
            <span>TECHNICAL DATA SHEET · TDS-HMI-01</span>
            <span>Revision: weekly · Grade: 99.9% insight</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4">
            <div className="border-b border-[#2a3a57] p-5 md:border-r lg:border-b-0">
              <div className={sec} style={mono}>§1 IDENTIFICATION</div>
              <Link href="/" className="mt-3 flex items-center gap-2.5">
                <Image src="/logo1.png" alt="HydroMetInsight logo" width={26} height={26} className="h-[26px] w-[26px] object-contain" />
                <span className="text-xl font-extrabold text-white">HydroMet<span className="text-[#93D419]">Insight</span></span>
              </Link>
              <p className="mt-3 text-sm leading-relaxed text-gray-400">
                Independent insights on hydrometallurgy, critical metals and battery recycling.
              </p>
            </div>

            <div className="border-b border-[#2a3a57] p-5 lg:border-b-0 lg:border-r">
              <div className={sec} style={mono}>§2 COMPOSITION</div>
              <nav aria-label="News topics" className="mt-2">
                <ul className="text-sm">
                  {topics.map(([slug, label, code], i) => (
                    <li key={slug} className={`flex items-center justify-between py-1.5 ${i < topics.length - 1 ? 'border-b border-dashed border-[#1f2a3d]' : ''}`}>
                      <Link href={slug.startsWith('/') ? slug : `/category/${slug}`} className="text-gray-200 transition-colors hover:text-[#93D419]">{label}</Link>
                      <span className="text-gray-500" style={mono}>{code}</span>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>

            <div className="border-b border-[#2a3a57] p-5 md:border-r lg:border-b-0">
              <div className={sec} style={mono}>§3 HANDLING</div>
              <nav aria-label="Site" className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 text-sm">
                {links.map(([href, label]) => (
                  <Link key={href} href={href} className="text-gray-200 transition-colors hover:text-[#93D419]">{label}</Link>
                ))}
              </nav>
              <div className={`${sec} mt-6`} style={mono}>§4 EXPOSURE CHANNELS</div>
              <div className="mt-2 flex items-center gap-1">
                {socials.map(([href, label, d]) => (
                  <a key={href} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
                    className="flex h-10 w-10 items-center justify-center rounded border border-transparent text-gray-400 transition-colors hover:border-[#2a3a57] hover:text-[#93D419]">
                    <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
                  </a>
                ))}
              </div>
            </div>

            <form onSubmit={handleNewsletterSubmit} className="bg-[#0f1a2e] p-5">
              <div className={sec} style={mono}>§5 SUPPLY</div>
              <p className="mt-3 text-lg font-bold leading-snug text-white">Delivered weekly, in 3-minute doses.</p>
              <label htmlFor="footer-email" className="mt-4 block text-[11px] text-gray-400" style={mono}>CONSIGNEE E-MAIL</label>
              <input
                id="footer-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                autoComplete="email"
                className="mt-1.5 h-11 w-full rounded border border-[#2a3a57] bg-[#0b1220] px-3 text-sm text-white placeholder-gray-500 focus:border-[#93D419] focus:outline-none focus:ring-1 focus:ring-[#93D419]"
              />
              <label className="mt-2.5 flex items-start gap-2 text-[11px] leading-relaxed text-gray-400">
                <input
                  id="newsletter-consent"
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-gray-600 bg-gray-800 accent-[#93D419]"
                />
                <span>
                  I agree to the <Link href="/privacy" className="text-[#93D419] underline hover:text-[#b5ec4a]">Privacy Policy</Link> and consent to receiving newsletter emails. Unsubscribe at any time.
                </span>
              </label>
              <button
                type="submit"
                disabled={isSubmitting || !consent}
                className="mt-3 h-11 w-full rounded bg-[#93D419] text-[13px] font-semibold tracking-wider text-[#0b1220] transition-colors hover:bg-[#a6e22c] disabled:cursor-not-allowed disabled:opacity-50"
                style={mono}
              >
                {isSubmitting ? 'PROCESSING…' : 'PLACE STANDING ORDER'}
              </button>
              {submitStatus === 'success' && <p className="mt-2 text-xs text-[#93D419]" role="status">{submitMessage}</p>}
              {submitStatus === 'error' && <p className="mt-2 text-xs text-red-400" role="alert">{submitMessage}</p>}
            </form>
          </div>

          <div className="flex flex-col gap-2 border-t border-[#2a3a57] px-5 py-3 text-xs text-gray-400 sm:flex-row sm:items-center sm:justify-between" style={mono}>
            <span>© {new Date().getFullYear()} HydroMetInsight. All rights reserved.</span>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <Link href="/privacy" className="transition-colors hover:text-[#93D419]">Privacy Policy</Link>
              <Link href="/terms" className="transition-colors hover:text-[#93D419]">Terms of Service</Link>
              <button
                type="button"
                onClick={() => {
                  const w = window as any
                  w.googlefc = w.googlefc || {}
                  w.googlefc.callbackQueue = w.googlefc.callbackQueue || []
                  w.googlefc.callbackQueue.push(() => w.googlefc.showRevocationMessage?.())
                }}
                className="transition-colors hover:text-[#93D419]"
              >
                Cookie settings
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
