'use client'

import { useState } from 'react'

export const inputCls = 'h-8 w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-xs font-normal text-white focus:border-[#93D419] focus:outline-none'
export const thinScroll = { scrollbarColor: '#1f2b45 #0b1220', scrollbarWidth: 'thin' as const }

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-[11px] font-semibold text-slate-400">{label}<div className="mt-1">{children}</div></label>
}
export function Btn({ children, onClick, title, danger, accent, disabled, wide }: { children: React.ReactNode; onClick: () => void; title?: string; danger?: boolean; accent?: boolean; disabled?: boolean; wide?: boolean }) {
  return (
    <button type="button" onClick={onClick} title={title} disabled={disabled}
      className={`h-8 rounded-md px-2.5 text-xs font-semibold disabled:opacity-40 ${wide ? 'w-full' : 'flex-1'} ${accent ? 'bg-[#93D419] text-[#0b1220] hover:brightness-110' : danger ? 'border border-red-400/40 text-red-300 hover:bg-red-500/10' : 'border border-[#1f2b45] text-slate-200 hover:bg-white/5'}`}>
      {children}
    </button>
  )
}
export function ToolBtn({ on, accent, disabled, onClick, title, children }: { on?: boolean; accent?: boolean; disabled?: boolean; onClick: () => void; title?: string; children: React.ReactNode }) {
  return (
    <button type="button" title={title} aria-pressed={on} disabled={disabled} onClick={onClick}
      className={`h-7 whitespace-nowrap rounded-md px-2.5 font-semibold disabled:opacity-40 ${on ? 'bg-[#93D419] text-[#0b1220]' : accent ? 'border border-[#93D419]/60 text-[#93D419] hover:bg-[#93D419]/10' : 'text-slate-300 hover:bg-white/10'}`}>
      {children}
    </button>
  )
}
export const H = ({ children }: { children: React.ReactNode }) => <div className="text-[13px] font-bold text-white">{children}</div>

/** A part of the side panel that opens and closes, and stays as it was left. */
export function Section({ id, title, value, first, children }: { id: string; title: string; value?: string; first?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(() => { try { const v = localStorage.getItem(`hc-draw-sec-${id}`); return v ? v === '1' : !!first } catch { return !!first } })
  const flip = () => { setOpen(!open); try { localStorage.setItem(`hc-draw-sec-${id}`, open ? '0' : '1') } catch { /* not kept */ } }
  return (
    <section className={first ? '' : 'border-t border-[#1f2b45]'}>
      <button type="button" aria-expanded={open} onClick={flip} className="flex h-10 w-full items-center gap-2 text-left text-xs font-semibold text-slate-200 hover:text-white"><span className="flex-1">{title}</span>{value && <span className="font-normal text-slate-400">{value}</span>}<span aria-hidden="true" className="text-slate-400">{open ? '▾' : '▸'}</span></button>
      {open && <div className="space-y-3 pb-4">{children}</div>}
    </section>
  )
}
