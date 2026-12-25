'use client'

import { useEffect, useRef, useState } from 'react'
import { rememberShell } from './Boot'

const COOKIE = 'hc_sidebar'

/**
 * Left column that switches between the full menu and an icon strip. The choice is kept in a cookie, so every page opens the same way.
 * The toggle sits just above the profile in both states, so it stays under the pointer.
 */
export default function SidebarFrame({ initialOpen, wide, wideFoot, narrow, narrowFoot }: { initialOpen: boolean; wide: React.ReactNode; wideFoot: React.ReactNode; narrow: React.ReactNode; narrowFoot: React.ReactNode }) {
  const [open, setOpen] = useState(initialOpen)
  const button = useRef<HTMLButtonElement>(null)
  const toggled = useRef(false)
  // The button is a new element after each switch; hand keyboard focus over to it
  useEffect(() => {
    if (toggled.current) button.current?.focus({ preventScroll: true })
  }, [open])
  useEffect(() => rememberShell(open ? 260 : 64, !!document.querySelector('[data-hc-root].hc-light')), [open])
  function toggle() {
    const next = !open
    toggled.current = true
    setOpen(next)
    document.cookie = `${COOKIE}=${next ? 'open' : 'closed'}; path=/hydrocore; max-age=31536000; samesite=lax`
  }
  const icon = (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
      <path d={open ? 'M16 10l-2 2 2 2' : 'M14 10l2 2-2 2'} />
    </svg>
  )
  return open ? (
    <aside aria-label="HydroCore" className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-[#1f2b45] bg-[#0b1220] lg:flex">
      {wide}
      <button ref={button} type="button" onClick={toggle} aria-expanded="true" className="mx-2 mb-2 flex h-10 shrink-0 items-center gap-3 rounded-lg px-3 text-left text-[13px] font-semibold text-slate-300 hover:bg-white/5 hover:text-white">
        {icon}
        Collapse menu
      </button>
      {wideFoot}
    </aside>
  ) : (
    <aside aria-label="HydroCore" className="sticky top-0 hidden h-screen w-16 shrink-0 flex-col items-center border-r border-[#1f2b45] bg-[#0b1220] pb-4 pt-4 lg:flex">
      {narrow}
      <button ref={button} type="button" onClick={toggle} aria-expanded="false" title="Expand menu" aria-label="Expand menu" className="mb-6 mt-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white">
        {icon}
      </button>
      {narrowFoot}
    </aside>
  )
}
