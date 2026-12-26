'use client'

// Opens with a right-click (or a double-click on a symbol): properties and actions, next to the object.
import { useLayoutEffect, useRef, useState } from 'react'
import { LINE_KINDS, SYM, type DItem, type DLine, type DrawingKind, type LineKind } from '@/lib/hydrocore/drawingModel'
import { Icon, type IconName } from './icons'
import { DataFields, SizeBox, TagFields, propsFor, type Patch } from './ItemForm'
import { Btn, Field, inputCls, thinScroll } from './ui'

export type Act = { icon?: IconName; label: string; keys?: string; run: () => void; danger?: boolean; off?: boolean; stay?: boolean }

export default function ContextCard({ at, title, sub, kind, item, line, same, acts, onItem, onLine, onSize, onSame, onClose }: {
  at: { x: number; y: number }; title: string; sub?: string; kind: DrawingKind
  item?: DItem; line?: DLine; same: number; acts: Act[]
  onItem: Patch; onLine: (p: Partial<DLine>, key?: string) => void
  onSize: (sx: number, sy: number, key?: string) => void; onSame: () => void; onClose: () => void
}) {
  const box = useRef<HTMLDivElement>(null), first = useRef<HTMLInputElement>(null)
  const [pos, setPos] = useState({ left: at.x + 8, top: at.y + 8 })
  useLayoutEffect(() => {
    const b = box.current?.getBoundingClientRect()
    if (!b) return
    const left = at.x + 8 + b.width > innerWidth - 8 ? Math.max(8, at.x - b.width - 8) : at.x + 8
    setPos({ left, top: Math.max(8, Math.min(at.y + 8, innerHeight - b.height - 8)) })
  }, [at.x, at.y])
  useLayoutEffect(() => { first.current?.focus({ preventScroll: true }); first.current?.select() }, [item?.id])
  const form = item && item.sym !== 'node', data = item && propsFor(item).length > 0
  const btns = acts.filter((a) => a.icon), rows = acts.filter((a) => !a.icon)
  const go = (a: Act) => { a.run(); if (!a.stay) onClose() }
  return (
    <div ref={box} role="dialog" aria-label={`${title} properties`} data-ctx style={{ ...pos, ...thinScroll, width: form ? 304 : 224, maxHeight: 'calc(100vh - 16px)' }}
      className="fixed z-40 overflow-y-auto rounded-xl border border-[#2a3a5c] bg-[#111c33] text-xs shadow-2xl"
      onKeyDown={(e) => { if (e.key === 'Escape' || (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT')) { e.preventDefault(); onClose() } e.stopPropagation() }}>
      <div className="flex items-start gap-2 px-3 pb-2 pt-2.5"><div className="min-w-0 flex-1"><div className="truncate text-[13px] font-bold text-white">{title}</div>{sub && <div className="truncate text-[11px] text-slate-400">{sub}</div>}</div>
        <button type="button" aria-label="Close" onClick={onClose} className="h-6 w-6 shrink-0 rounded-md text-base leading-none text-slate-300 hover:bg-white/10">×</button></div>
      {btns.length > 0 && <div className="flex gap-1 border-y border-[#1f2b45] px-2 py-1.5">{btns.map((a) => (
        <button key={a.label} type="button" disabled={a.off} onClick={() => go(a)} title={`${a.label}${a.keys ? ` (${a.keys})` : ''}`} className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-md py-1.5 text-[10px] font-semibold disabled:opacity-40 ${a.danger ? 'text-red-300 hover:bg-red-500/10' : 'text-slate-200 hover:bg-white/10'}`}><Icon n={a.icon!} />{a.label}</button>))}</div>}
      {form && <div className="space-y-2.5 px-3 py-2.5">
        <TagFields item={item!} onItem={onItem} first={first} />
        {data && <div className="grid grid-cols-2 gap-2"><DataFields item={item!} onItem={onItem} /></div>}
        <SizeBox item={item!} same={same} onSize={onSize} onSame={onSame} compact />
      </div>}
      {line && <div className="space-y-2.5 px-3 py-2.5">
        <Field label="Line type"><select value={line.kind} onChange={(e) => onLine({ kind: e.target.value as LineKind })} className={inputCls}>{LINE_KINDS.filter((k) => kind === 'pid' || !k.pid).map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></Field>
        <Field label="Line number or label"><input value={line.label || ''} onChange={(e) => onLine({ label: e.target.value.slice(0, 60) || undefined, no: undefined }, 'label')} className={inputCls} /></Field>
        <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={!!line.arrow} onChange={(e) => onLine({ arrow: e.target.checked || undefined })} className="accent-[#93D419]" /> Flow arrow at the end</label>
      </div>}
      {rows.length > 0 && <div className="border-t border-[#1f2b45] p-1">{rows.map((a) => (
        <button key={a.label} type="button" disabled={a.off} onClick={() => go(a)} className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-slate-200 hover:bg-white/10 disabled:opacity-40"><span>{a.label}</span>{a.keys && <span className="text-[10.5px] text-slate-400">{a.keys}</span>}</button>))}</div>}
      {(form || line) && <div className="border-t border-[#1f2b45] p-2"><Btn wide accent onClick={onClose}>Done</Btn></div>}
    </div>
  )
}
