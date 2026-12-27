'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/**
 * Test data entered away from the page: in a pop-up over it, or in a window of its own beside it.
 * Both show the same live table, so the calculation follows while numbers are typed.
 */
export default function DataPopup({ title, summary, empty, children }: { title: string; summary: React.ReactNode; empty?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false), [blocked, setBlocked] = useState(false)
  const [host, setHost] = useState<HTMLElement | null>(null)
  const win = useRef<Window | null>(null), panel = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => { setOpen(false); button.current?.focus() }, [])

  const separate = () => {
    if (win.current && !win.current.closed) { win.current.focus(); return }
    const w = Math.min(1240, window.screen.availWidth - 60), h = Math.min(820, window.screen.availHeight - 80)
    const x = window.open('', '_blank', `popup=yes,width=${w},height=${h},left=${Math.max(0, window.screenX + 60)},top=${Math.max(0, window.screenY + 60)}`)
    if (!x) { setBlocked(true); setOpen(true); return }
    // The window is part of this page: it borrows the styles and the theme
    const d = x.document, root = d.createElement('div')
    document.querySelectorAll<HTMLElement>('style, link[rel="stylesheet"]').forEach((n) => { const c = d.importNode(n, true); if (n instanceof HTMLLinkElement) c.setAttribute('href', n.href); d.head.appendChild(c) })
    d.title = `${title} · HydroCore`; d.documentElement.lang = 'en'; d.documentElement.className = document.documentElement.className; d.body.className = document.body.className
    root.setAttribute('data-hc-root', ''); root.className = `h-screen overflow-y-auto bg-[#111c33] text-white ${document.querySelector('[data-hc-root]')?.classList.contains('hc-light') ? 'hc-light' : ''}`
    d.body.replaceChildren(root)
    win.current = x; setBlocked(false); setOpen(false); setHost(root)
  }
  useEffect(() => {
    if (!host) return
    const w = win.current, end = () => { w?.close() }
    const t = window.setInterval(() => { if (!w || w.closed) setHost(null) }, 300)
    window.addEventListener('pagehide', end)
    return () => { window.clearInterval(t); window.removeEventListener('pagehide', end); w?.close() }
  }, [host])
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close(); return }
      if (e.key !== 'Tab' || !panel.current) return
      const f = Array.from(panel.current.querySelectorAll<HTMLElement>('button:not(:disabled), input, textarea')), a = document.activeElement
      if (e.shiftKey && (a === f[0] || a === panel.current)) { e.preventDefault(); f[f.length - 1]?.focus() } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0]?.focus() }
    }
    window.addEventListener('keydown', key)
    panel.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = prev }
  }, [open, close])

  return (
    <div>
      <div className="text-xs leading-relaxed text-slate-300">{summary}</div>
      <div className="mt-3 flex">
        <button ref={button} type="button" aria-label={`${empty ? 'Enter' : 'Edit'} test data: ${title}`} onClick={() => (host ? separate() : setOpen(true))} className={`h-10 flex-1 rounded-l-lg px-4 text-sm font-bold ${empty ? 'bg-[#93D419] text-[#0b1220] hover:brightness-110' : 'border border-[#93D419] text-[#93D419] hover:bg-white/5'}`}>{host ? 'Show the data window' : empty ? 'Enter test data' : 'Edit test data'}</button>
        <button type="button" onClick={separate} title="Open in a separate window" aria-label={`Open in a separate window: ${title}`} className="flex h-10 w-11 items-center justify-center rounded-r-lg border border-l-0 border-[#93D419] text-[#93D419] hover:bg-white/5"><WindowIcon /></button>
      </div>
      {open && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
          <div ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="flex max-h-full w-full max-w-[1240px] flex-col overflow-hidden rounded-2xl border border-[#2a3a5c] bg-[#111c33] text-left text-white shadow-2xl shadow-black/50 focus:outline-none">
            <div className="flex items-center gap-3 border-b border-[#1f2b45] px-5 py-3">
              <h2 className="text-base font-bold text-white">{title}</h2>
              <button type="button" onClick={separate} className="ml-auto flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-[#93D419] hover:bg-white/5"><WindowIcon />Open in a separate window</button>
              <button type="button" onClick={close} className="h-9 rounded-lg bg-[#93D419] px-5 text-sm font-bold text-[#0b1220] hover:brightness-110">Done</button>
            </div>
            {blocked && <p role="alert" className="border-b border-[#1f2b45] px-5 py-2 text-sm text-amber-300">The browser blocked the window. Allow pop-ups for this site, or enter the data here.</p>}
            <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
          </div>
        </div>,
        document.querySelector('[data-hc-root]') ?? document.body,
      )}
      {host && createPortal(
        <><header className="sticky top-0 z-10 flex items-center gap-3 border-b border-[#1f2b45] bg-[#111c33] px-5 py-3"><h1 className="text-base font-bold text-white">{title}</h1><span className="text-xs text-slate-400">Changes go straight into the calculation.</span><button type="button" onClick={() => win.current?.close()} className="ml-auto h-9 rounded-lg bg-[#93D419] px-5 text-sm font-bold text-[#0b1220] hover:brightness-110">Done</button></header><div className="p-5">{children}</div></>,
        host,
      )}
    </div>
  )
}

const WindowIcon = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
