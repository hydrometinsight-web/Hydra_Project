'use client'

import { useState } from 'react'
import Link from 'next/link'

const COOKIE = 'hc_tools'

/** Home row of the wide sidebar with the tools as a sub-menu. Open or closed is kept in a cookie, like the sidebar itself. */
export default function HomeNav({ tools, current, initialOpen }: { tools: { slug: string; title: string; href: string }[]; current: string; initialOpen: boolean }) {
  const [open, setOpen] = useState(initialOpen)
  const on = current === 'home'
  function toggle() {
    const next = !open
    setOpen(next)
    document.cookie = `${COOKIE}=${next ? 'open' : 'closed'}; path=/hydrocore; max-age=31536000; samesite=lax`
  }
  return (
    <div>
      <div className={`flex items-center rounded-lg text-sm font-semibold ${on ? 'bg-[#1a2744] text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}>
        <Link href="/hydrocore/demo" aria-current={on ? 'page' : undefined} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2.5 pl-3">
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={on ? '#93D419' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M3 11l9-7 9 7M5 10v10h14V10" /></svg>
          Home
        </Link>
        <button type="button" onClick={toggle} aria-expanded={open} aria-controls="hc-home-tools" aria-label={open ? 'Hide tools' : 'Show tools'} title={open ? 'Hide tools' : 'Show tools'} className="mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-white/5 hover:text-white">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`}><path d="M9 6l6 6-6 6" /></svg>
        </button>
      </div>
      <ul id="hc-home-tools" hidden={!open} className="mb-2 mt-1">
        {tools.map((t) => (
          <li key={t.slug}>
            <Link href={t.href} aria-current={current === t.slug ? 'page' : undefined} className={`block truncate rounded-lg py-1.5 pl-11 pr-3 text-[13px] ${current === t.slug ? 'bg-[#1a2744] font-semibold text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}>{t.title}</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
