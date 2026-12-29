'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { keepTheme } from '@/lib/hydrocore/theme'
import './boot.css'

// True once a HydroCore page has been open in this window. Only ever set in the browser.
let opened = false
// Menu width and theme of the page being left, kept while the next one loads
let shell = { menu: 0, light: false }
export const rememberShell = (menu: number, light: boolean) => { shell = { menu, light } }

/** Remembers that the app is open, so moving between pages does not replay the opening screen, and the theme of the page for the next start. */
export function BootDone() {
  const path = usePathname()
  useEffect(() => {
    opened = true
    const read = () => { const root = document.querySelector('[data-hc-root]:not(.hc-wait)'); if (root) keepTheme(root.classList.contains('hc-light') ? 'light' : 'dark'); return !!root }
    if (read()) return
    // The page is still loading
    const o = new MutationObserver(() => { if (read()) o.disconnect() })
    o.observe(document.body, { childList: true, subtree: true })
    return () => o.disconnect()
  }, [path])
  return null
}

const WAVE = 'M-480 0q60 -26 120 0q60 26 120 0q60 -26 120 0q60 26 120 0q60 -26 120 0q60 26 120 0q60 -26 120 0q60 26 120 0q60 -26 120 0q60 26 120 0q60 -26 120 0q60 26 120 0V520H-480Z'

function Mark({ id }: { id: string }) {
  return (
    <svg className="hc-boot-mark" viewBox="0 0 487 501" aria-hidden="true">
      <defs><clipPath id={id}><path d="M196.6 65.4L373.6 166.4A94 94 0 0 1 380.1 325.6L231.1 427.6A94 94 0 0 1 84.9 362.8L56.9 159.8A94 94 0 0 1 196.6 65.4Z" /></clipPath></defs>
      <g clipPath={`url(#${id})`}>
        <g className="hc-boot-level"><path className="hc-boot-org" d={WAVE} /><path className="hc-boot-aq" d={WAVE} /></g>
        <circle className="hc-boot-bub" cx="190" cy="400" r="9" /><circle className="hc-boot-bub" cx="255" cy="380" r="6" /><circle className="hc-boot-bub" cx="140" cy="380" r="7" />
      </g>
      <path d="M208.5 44.5L385.5 145.5A118 118 0 0 1 393.7 345.4L244.7 447.4A118 118 0 0 1 61.1 366.1L33.1 163.1A118 118 0 0 1 208.5 44.5Z" fill="none" stroke="var(--hc-ring, #e2ffac)" strokeWidth="50" />
    </svg>
  )
}

/** Shown while a HydroCore page loads: the full opening screen first, then a quiet version inside the app. */
export default function Boot() {
  const [app] = useState(() => (opened ? shell : null))
  if (!app) return (
    <div role="status" aria-label="Opening HydroCore" className="hc-boot">
      <Mark id="hc-boot-clip" />
      <div className="hc-boot-word" aria-hidden="true"><b>HydroCore</b><span>by HydroMetInsight</span></div>
    </div>
  )
  return (
    <div data-hc-root role="status" aria-label="Loading" className={`hc-wait flex min-h-screen bg-[#0b1220] ${app.light ? 'hc-light' : ''}`}>
      {app.menu > 0 && <div className="hidden shrink-0 border-r border-[#1f2b45] lg:block" style={{ width: app.menu }} />}
      <div className="hc-wait-in flex flex-1 items-center justify-center"><Mark id="hc-wait-clip" /></div>
    </div>
  )
}
