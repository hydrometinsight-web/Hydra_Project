'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'

const links: { href: string; label: string; badge?: string }[] = [
  { href: '/', label: 'Home' },
  { href: '/news', label: 'News' },
  { href: '/techinsight', label: 'Tech Insights' },
  { href: '/atlas', label: 'Atlas' },
  { href: '/events', label: 'Events' },
  { href: '/hydrocore', label: 'HydroCore', badge: 'Soon' },
  { href: '/sponsor', label: 'Sponsors' },
  { href: '/calculations', label: 'Calculations' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  // Close the menu after navigating
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname?.startsWith(href)

  return (
    <nav className="bg-gradient-to-b from-gray-900 via-gray-900 to-black border-b border-gray-800 shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link href="/" className="flex shrink-0 items-center space-x-2.5 hover:opacity-90 transition-opacity">
            <Image
              src="/logo1.png"
              alt="HydroMetInsight Logo"
              width={28}
              height={28}
              className="w-7 h-7 object-contain opacity-90"
            />
            <span className="text-lg font-semibold text-white">HydroMetInsight</span>
          </Link>

          <div className="hidden lg:flex items-center space-x-5 xl:space-x-8 ml-auto">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="inline-flex items-center whitespace-nowrap text-gray-300 hover:text-[#93D419] transition-colors text-sm font-medium"
              >
                {l.label}
                {l.badge && (
                  <span className="ml-1.5 rounded-full border border-[#93D419]/50 bg-[#93D419]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#93D419]">
                    {l.badge}
                  </span>
                )}
              </Link>
            ))}
            <Link href="/search" aria-label="Search" title="Search" className="text-gray-300 hover:text-[#93D419] transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" strokeWidth={2} /><path strokeLinecap="round" strokeWidth={2} d="M20 20l-3.5-3.5" /></svg>
            </Link>
          </div>

          {/* Mobile menu button */}
          <div className="lg:hidden flex items-center gap-3">
            <Link href="/search" aria-label="Search" className="text-gray-300 hover:text-[#93D419] transition-colors p-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" strokeWidth={2} /><path strokeLinecap="round" strokeWidth={2} d="M20 20l-3.5-3.5" /></svg>
            </Link>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="mobile-menu"
              className="text-gray-300 hover:text-[#93D419] transition-colors p-2 -mr-2"
            >
              {open ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 6l12 12M18 6L6 18" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile dropdown */}
      {open && (
        <div id="mobile-menu" className="lg:hidden max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-gray-800 bg-gray-950">
          <div className="px-4 py-2 flex flex-col">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`flex items-center py-3 text-base font-medium border-b border-gray-800/60 last:border-b-0 transition-colors ${
                  isActive(l.href) ? 'text-[#93D419]' : 'text-gray-200 hover:text-[#93D419]'
                }`}
              >
                {l.label}
                {l.badge && (
                  <span className="ml-1.5 rounded-full border border-[#93D419]/50 bg-[#93D419]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#93D419]">
                    {l.badge}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  )
}
