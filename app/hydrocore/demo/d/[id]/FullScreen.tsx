'use client'

import { useEffect, useState } from 'react'

/** Shows the drawing on the whole screen, and back. */
export default function FullScreen() {
  const [full, setFull] = useState(false)
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); f(); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])
  const label = full ? 'Leave full screen (Esc)' : 'Full screen'
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={full} onClick={() => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch(() => {}) }}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10">
      <svg aria-hidden="true" width={15} height={15} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><path d={full ? 'M6.5 2.5v4h-4M9.5 13.5v-4h4M6.5 6.5L2.5 2.5M9.5 9.5l4 4' : 'M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5L9.5 6.5M2.5 13.5l4-4'} /></svg>
    </button>
  )
}
