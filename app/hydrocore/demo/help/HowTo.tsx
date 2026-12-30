'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { GUIDES, showSection } from './guides'
import { LangSwitch, useLang } from './lang'

/** Opens the guide of the current tool, at a section when one is named. */
export const openGuide = (section = '') => window.dispatchEvent(new CustomEvent('hc-guide', { detail: section }))

// The separate guide window, while it is open
let win: Window | null = null
let winSlug = ''
const inWindow = (slug: string) => !!win && !win.closed && winSlug === slug

/** Opens the guide in its own window, or brings the open one to the front. A new tab if the browser does not allow windows. */
function openWindow(slug: string, section = '') {
  const url = `/hydrocore/demo/help/${slug}${section ? `#guide-${section}` : ''}`
  if (inWindow(slug)) {
    if (section) win!.location.hash = `guide-${section}`
    win!.focus()
    return true
  }
  const h = Math.min(900, window.screen.availHeight - 80), w = 760
  const left = Math.max(0, window.screenX + window.outerWidth - w - 40), top = Math.max(0, window.screenY + 60)
  win = window.open(url, 'hc-guide', `popup=yes,width=${w},height=${h},left=${left},top=${top}`)
  winSlug = slug
  return !!win
}

/** Button and pop-up with the guide of a tool, which can also be moved to its own window. */
export default function HowTo({ slug, small }: { slug: string; small?: boolean }) {
  const g = GUIDES[slug], lang = useLang(), shown = lang === 'tr' && g?.tr ? g.tr : g
  const [open, setOpen] = useState(false)
  const [to, setTo] = useState('')
  const [blocked, setBlocked] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!g) return
    const on = (e: Event) => { const to = (e as CustomEvent<string>).detail || ''; if (inWindow(slug)) { openWindow(slug, to); return } setTo(to); setOpen(true) }
    window.addEventListener('hc-guide', on)
    return () => window.removeEventListener('hc-guide', on)
  }, [g, slug])
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); button.current?.focus() }
      if (e.key !== 'Tab' || !panel.current) return
      // Keep the focus inside the pop-up
      const f = Array.from(panel.current.querySelectorAll<HTMLElement>('button, a[href]')), a = document.activeElement
      if (e.shiftKey && (a === f[0] || a === panel.current)) { e.preventDefault(); f[f.length - 1]?.focus() }
      else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0]?.focus() }
    }
    window.addEventListener('keydown', key)
    panel.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const stop = showSection(() => panel.current, to)
    return () => { window.removeEventListener('keydown', key); stop(); document.body.style.overflow = prev }
  }, [open, to])
  if (!g) return null
  const close = () => { setOpen(false); button.current?.focus() }
  const separate = () => { if (openWindow(slug)) { setOpen(false); setBlocked(false) } else { setBlocked(true); setOpen(true) } }
  return (
    <>
      <span className={`inline-flex shrink-0 font-semibold ${small ? 'h-8 rounded-md text-xs text-slate-200 [&_button]:border-l-0' : 'h-10 rounded-lg border border-[#93D419] text-sm text-[#93D419]'}`}>
        <button ref={button} type="button" aria-expanded={open} onClick={() => { if (inWindow(slug)) { openWindow(slug); return } setTo(''); setOpen(!open) }} className="whitespace-nowrap rounded-l-lg px-4 hover:bg-white/5">How to use</button>
        <button type="button" onClick={separate} aria-label="Open the guide in a separate window" title="Open in a separate window" className="flex w-10 items-center justify-center rounded-r-lg border-l border-[#93D419] hover:bg-white/5"><WindowIcon /></button>
      </span>
      {open && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
          <div ref={panel} role="dialog" aria-modal="true" aria-label={shown.title} tabIndex={-1} className="flex max-h-full w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-[#2a3a5c] bg-[#111c33] text-left shadow-2xl shadow-black/50 focus:outline-none sm:h-[min(820px,100%)]">
            <div className="flex items-center gap-3 border-b border-[#1f2b45] px-5 py-3">
              <h2 className="text-base font-bold text-white">{shown.title}</h2>
              {g.tr && <LangSwitch className="ml-auto" />}
              <button type="button" onClick={separate} className={`${g.tr ? '' : 'ml-auto'} flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-[#93D419] hover:bg-white/5`}><WindowIcon />{lang === 'tr' && g.tr ? 'Ayrı pencerede aç' : 'Open in a separate window'}</button>
              <button type="button" onClick={close} aria-label="Close the guide" className="h-9 w-9 rounded-lg text-lg text-slate-300 hover:bg-white/5">×</button>
            </div>
            {blocked && <p role="alert" className="border-b border-[#1f2b45] px-5 py-2 text-sm text-amber-300">The browser blocked the window. Allow pop-ups for this site, or <a href={`/hydrocore/demo/help/${slug}`} target="_blank" rel="noopener" className="font-semibold underline">open the guide in a new tab</a>.</p>}
            <div className="min-h-0 flex-1 overflow-y-auto"><shown.Body /></div>
          </div>
        </div>,
        // Inside the themed root, so the light theme reaches the pop-up too
        document.querySelector('[data-hc-root]') ?? document.body,
      )}
    </>
  )
}

const WindowIcon = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
