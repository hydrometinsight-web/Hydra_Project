'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'

const GUIDES: Record<string, { title: string; Body: React.ComponentType }> = {
  'ree-separation': { title: 'How to use REE separation', Body: dynamic(() => import('./ReeGuide'), { loading: () => <p className="p-5 text-sm text-slate-400">Loading…</p> }) },
}

/** Opens the guide of the current tool, at a section when one is named. */
export const openGuide = (section = '') => window.dispatchEvent(new CustomEvent('hc-guide', { detail: section }))

/** Button and side panel. The page stays usable, so the steps can be followed while typing. */
export default function HowTo({ slug }: { slug: string }) {
  const g = GUIDES[slug]
  const [open, setOpen] = useState(false)
  const [to, setTo] = useState('')
  const panel = useRef<HTMLElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!g) return
    const on = (e: Event) => { setTo((e as CustomEvent<string>).detail || ''); setOpen(true) }
    window.addEventListener('hc-guide', on)
    return () => window.removeEventListener('hc-guide', on)
  }, [g])
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus() } }
    window.addEventListener('keydown', key)
    panel.current?.focus()
    // The text loads on first use, so wait until the section exists
    let tries = 0
    const t = to ? window.setInterval(() => { const el = panel.current?.querySelector(`#guide-${to}`); if (el) el.scrollIntoView({ block: 'start' }); if (el || ++tries > 40) window.clearInterval(t) }, 100) : 0
    return () => { window.removeEventListener('keydown', key); window.clearInterval(t) }
  }, [open, to])
  if (!g) return null
  return (
    <>
      <button ref={button} type="button" aria-expanded={open} onClick={() => { setTo(''); setOpen(!open) }} className="h-10 whitespace-nowrap rounded-lg border border-[#93D419] px-4 text-sm font-semibold text-[#93D419] hover:bg-white/5">How to use</button>
      {open && (
        <aside ref={panel} tabIndex={-1} aria-label={g.title} className="fixed bottom-0 right-0 top-0 z-40 flex w-full max-w-[560px] flex-col border-l border-[#2a3a5c] bg-[#111c33] text-left shadow-2xl shadow-black/50 focus:outline-none">
          <div className="flex items-center gap-3 border-b border-[#1f2b45] px-5 py-3">
            <h2 className="text-base font-bold text-white">{g.title}</h2>
            <button type="button" onClick={() => { setOpen(false); button.current?.focus() }} aria-label="Close the guide" className="ml-auto h-9 w-9 rounded-lg text-lg text-slate-300 hover:bg-white/5">×</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto"><g.Body /></div>
        </aside>
      )}
    </>
  )
}
