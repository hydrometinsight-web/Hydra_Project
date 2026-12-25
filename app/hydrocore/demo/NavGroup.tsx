'use client'

import { useState } from 'react'
import Link from 'next/link'

/** Main row of the wide sidebar with a sub-menu. Open or closed is kept in a cookie, like the sidebar itself. */
export default function NavGroup({ id, href, label, what, icon, on, count, cookie, initialOpen, children }: { id: string; href: string; label: string; what: string; icon: React.ReactNode; on: boolean; count?: number; cookie: string; initialOpen: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(initialOpen)
  function toggle() {
    const next = !open
    setOpen(next)
    document.cookie = `${cookie}=${next ? 'open' : 'closed'}; path=/hydrocore; max-age=31536000; samesite=lax`
  }
  const hint = `${open ? 'Hide' : 'Show'} ${what}`
  return (
    <div>
      <div className={`flex items-center rounded-lg text-sm font-semibold ${on ? 'bg-[#1a2744] text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}>
        <Link href={href} aria-current={on ? 'page' : undefined} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2.5 pl-3">
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={on ? '#93D419' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{icon}</svg>
          <span className="flex-1">{label}</span>
          {count !== undefined && <span className="pr-1 text-xs font-normal text-slate-400">{count}</span>}
        </Link>
        <button type="button" onClick={toggle} aria-expanded={open} aria-controls={id} aria-label={hint} title={hint} className="mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-white/5 hover:text-white">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`}><path d="M9 6l6 6-6 6" /></svg>
        </button>
      </div>
      <div id={id} hidden={!open} className="mb-2 mt-1">{children}</div>
    </div>
  )
}
