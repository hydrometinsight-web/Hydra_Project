'use client'

import { useEffect, useState } from 'react'

/** Window buttons of the drawing tab, on the left: close, back to the list, full screen. The signs show on hover and focus. */
export default function WindowButtons({ onClose, onList }: { onClose: () => void; onList: () => void }) {
  const [full, setFull] = useState(false)
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); f(); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])
  const toggle = () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch(() => {}) }
  const all: [string, string, string, () => void][] = [
    ['Close this drawing', '#ff5f57', 'M3.5 3.5l5 5M8.5 3.5l-5 5', onClose],
    ['Show the list of drawings. This drawing stays open', '#febc2e', 'M3 6h6', onList],
    [full ? 'Leave full screen (Esc)' : 'Full screen', '#28c840', full ? 'M5.2 2.8v2.4H2.8M6.8 9.2V6.8h2.4' : 'M6.5 2.8h2.7v2.7M5.5 9.2H2.8V6.5', toggle],
  ]
  return (
    <div role="group" aria-label="Window" className="group/win flex shrink-0 items-center">
      {all.map(([label, colour, d, run]) => (
        <button key={colour} type="button" title={label} aria-label={label} onClick={run} className="flex h-8 w-[22px] items-center justify-center rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#93D419]">
          <svg aria-hidden="true" width={13} height={13} viewBox="0 0 12 12"><circle cx={6} cy={6} r={6} style={{ fill: colour }} /><path d={d} fill="none" stroke="rgba(0,0,0,.62)" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" className="opacity-0 group-focus-within/win:opacity-100 group-hover/win:opacity-100" /></svg>
        </button>
      ))}
    </div>
  )
}
