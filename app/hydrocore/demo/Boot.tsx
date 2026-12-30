'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { keepTheme } from '@/lib/hydrocore/theme'
import './boot.css'

// True once a HydroCore page has been open in this window. Only ever set in the browser.
let opened = false
// Menu width of the page being left, kept while the next one loads. The theme comes from the document, so every page has it right.
let shell = { menu: 0 }
export const rememberShell = (menu: number) => { shell = { menu } }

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

const TILE = 'M512 256C512 462 462 512 256 512S0 462 0 256 50 0 256 0 512 50 512 256Z'
/** The app icon, alive: the liquids rise and swell inside the logo, and light passes over the tile. Its colours follow the theme. */
export function Mark({ id }: { id: string }) {
  const u = (k: string) => `url(#${id}-${k})`, stop = (o: string, v: string) => <stop offset={o} style={{ stopColor: `var(${v})` }} />
  return (
    <svg className="hc-boot-mark" viewBox="0 0 512 512" aria-hidden="true">
      <defs>
        <clipPath id={`${id}-in`}><path d="M196.6 65.4L373.6 166.4A94 94 0 0 1 380.1 325.6L231.1 427.6A94 94 0 0 1 84.9 362.8L56.9 159.8A94 94 0 0 1 196.6 65.4Z" /></clipPath>
        <clipPath id={`${id}-tile`}><path d={TILE} /></clipPath>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">{stop('0', '--hc-t1')}{stop('.55', '--hc-t2')}{stop('1', '--hc-t3')}</linearGradient>
        <linearGradient id={`${id}-ring`} x1="0" y1="0" x2=".7" y2="1">{stop('0', '--hc-r1')}{stop('.5', '--hc-r2')}{stop('1', '--hc-r3')}</linearGradient>
        <linearGradient id={`${id}-aq`} x1="0" y1="0" x2="0" y2=".6"><stop offset="0" stopColor="#b9f03c" /><stop offset="1" stopColor="#6ab500" /></linearGradient>
        <linearGradient id={`${id}-org`} x1="0" y1="0" x2="0" y2=".6"><stop offset="0" stopColor="#5cd0ff" /><stop offset="1" stopColor="#1477e0" /></linearGradient>
        <linearGradient id={`${id}-shine`}><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <path d={TILE} fill={u('bg')} strokeWidth="4" style={{ stroke: 'var(--hc-edge)' }} />
      <g transform="translate(93.5 88.7) scale(.68)">
        <g clipPath={u('in')}>
          <rect width="487" height="501" opacity=".5" style={{ fill: 'var(--hc-in)' }} />
          <g className="hc-boot-level">
            <g style={{ opacity: 'var(--hc-org)' }}><path className="hc-boot-org" d={WAVE} fill={u('org')} /></g>
            <g transform="translate(0 74)"><path className="hc-boot-aq" d={WAVE} fill={u('aq')} /></g>
          </g>
          <circle className="hc-boot-bub" cx="190" cy="400" r="10" /><circle className="hc-boot-bub" cx="255" cy="380" r="7" /><circle className="hc-boot-bub" cx="140" cy="380" r="8" />
        </g>
        <path d="M208.5 44.5L385.5 145.5A118 118 0 0 1 393.7 345.4L244.7 447.4A118 118 0 0 1 61.1 366.1L33.1 163.1A118 118 0 0 1 208.5 44.5Z" fill="none" stroke={u('ring')} strokeWidth="50" />
      </g>
      <g clipPath={u('tile')} style={{ opacity: 'var(--hc-shine)' }}><rect className="hc-boot-shine" x="-260" y="-60" width="190" height="640" fill={u('shine')} /></g>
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
    <div role="status" aria-label="Loading" className="hc-wait hc-wait-page flex min-h-screen">
      <div className="hc-wait-line" aria-hidden="true" />
      {app.menu > 0 && <div className="hc-wait-menu hidden shrink-0 lg:block" style={{ width: app.menu }} />}
      <div className="hc-wait-in flex flex-1 items-center justify-center"><Mark id="hc-wait-clip" /></div>
    </div>
  )
}
