'use client'

import { useState } from 'react'

const COOKIE = 'hc_sidebar'

function Toggle({ open, onClick }: { open: boolean; onClick: () => void }) {
  const label = open ? 'Collapse sidebar' : 'Expand sidebar'
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} aria-expanded={open} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M9 4v16" />
        <path d={open ? 'M16 10l-2 2 2 2' : 'M14 10l2 2-2 2'} />
      </svg>
    </button>
  )
}

/** Left column that switches between the full menu and an icon strip. The choice is kept in a cookie, so every page opens the same way. */
export default function SidebarFrame({ initialOpen, wide, narrow }: { initialOpen: boolean; wide: React.ReactNode; narrow: React.ReactNode }) {
  const [open, setOpen] = useState(initialOpen)
  function toggle() {
    const next = !open
    setOpen(next)
    document.cookie = `${COOKIE}=${next ? 'open' : 'closed'}; path=/hydrocore; max-age=31536000; samesite=lax`
  }
  return open ? (
    <aside aria-label="HydroCore" className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-[#1f2b45] bg-[#0b1220] lg:flex">
      <div className="absolute right-2 top-4 z-10"><Toggle open onClick={toggle} /></div>
      {wide}
    </aside>
  ) : (
    <aside aria-label="HydroCore" className="sticky top-0 hidden h-screen w-16 shrink-0 flex-col items-center gap-2 border-r border-[#1f2b45] bg-[#0b1220] py-4 lg:flex">
      <Toggle open={false} onClick={toggle} />
      {narrow}
    </aside>
  )
}
