'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

/** Small dialog used by every tool: start form, edit details. Closes on Escape, ×, or a click outside. */
export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const [root, setRoot] = useState<Element | null>(null)
  // Inside the themed root, so the light theme reaches the dialog too
  useEffect(() => setRoot(document.querySelector('[data-hc-root]') || document.body), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])
  if (!root) return null
  return createPortal(
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60">
      <div className="flex min-h-full items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div role="dialog" aria-modal="true" aria-labelledby="hc-modal-title" className="w-full max-w-md rounded-2xl border border-[#1f2b45] bg-[#111c33] p-6 text-left shadow-2xl">
          <div className="mb-4 flex items-start gap-3">
            <h2 id="hc-modal-title" className="text-lg font-bold text-white">{title}</h2>
            <button type="button" aria-label="Close" onClick={onClose} className="-mr-2 -mt-1 ml-auto flex h-9 w-9 items-center justify-center rounded-md text-xl text-slate-400 hover:bg-white/10 hover:text-white">×</button>
          </div>
          {children}
        </div>
      </div>
    </div>,
    root,
  )
}
