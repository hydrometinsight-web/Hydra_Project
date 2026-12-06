'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const KEY = 'hmi-announce-hydrocore-v1'

export default function AnnouncementBar() {
  const pathname = usePathname()
  const [show, setShow] = useState(false)

  useEffect(() => {
    try {
      setShow(localStorage.getItem(KEY) !== 'dismissed')
    } catch {
      setShow(true)
    }
  }, [])

  if (!show || pathname?.startsWith('/hydrocore')) return null

  const dismiss = () => {
    setShow(false)
    try {
      localStorage.setItem(KEY, 'dismissed')
    } catch {
      /* storage unavailable: hide for this visit only */
    }
  }

  return (
    <div className="relative bg-[#0b1220] text-slate-200 border-b border-gray-800">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-10 py-2.5 text-sm">
        <span className="rounded bg-[#93D419] px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-[#0b1220]">NEW</span>
        <span className="hidden sm:inline">We are building HydroCore, a flowsheet simulator for hydrometallurgy.</span>
        <span className="sm:hidden">HydroCore simulator is coming.</span>
        <Link href="/hydrocore" className="whitespace-nowrap font-bold text-[#93D419] hover:underline">
          Join the waitlist →
        </Link>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss announcement"
        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-200"
      >
        <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeWidth={2} d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  )
}
