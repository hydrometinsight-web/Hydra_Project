'use client'

import { useEffect, useRef, useState } from 'react'
import type { PlantSheet } from '@/lib/hydrocore/flowsheet'
import { OVERVIEW, WHOLE } from '@/lib/hydrocore/sheets'

/** Tabs under the drawing: the whole plant, the overview, and one for each sheet. */
export default function SheetBar({ sheets, active, counts, full, editing, onEditing, onOpen, onAdd, onRename, onPlace, onRemove }: {
  sheets: PlantSheet[]; active: string; counts: Record<string, number>; full: boolean; editing: string | null; onEditing: (id: string | null) => void
  onOpen: (id: string) => void; onAdd: () => void; onRename: (id: string, name: string) => void; onPlace: (id: string, index: number) => void; onRemove: (id: string) => void
}) {
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null), row = useRef<HTMLDivElement>(null)
  useEffect(() => { row.current?.querySelector<HTMLElement>('[data-on]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [active, sheets.length])
  useEffect(() => {
    if (!menu) return
    const off = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest?.('[data-sheetmenu]')) { if (e instanceof KeyboardEvent) e.stopPropagation(); setMenu(null) } }
    document.addEventListener('pointerdown', off, true); document.addEventListener('keydown', off, true)
    return () => { document.removeEventListener('pointerdown', off, true); document.removeEventListener('keydown', off, true) }
  }, [menu])
  const open = (id: string, el: HTMLElement) => { const b = el.getBoundingClientRect(); setMenu({ id, x: b.left, y: b.top }) }
  const look = 'hc-tab flex shrink-0 items-center text-xs font-semibold'
  const at = sheets.findIndex((s) => s.id === menu?.id), item = 'block w-full rounded px-3 py-1.5 text-left hover:bg-white/10 disabled:opacity-40'
  return (
    <nav aria-label="Sheets" className="flex h-8 shrink-0 border-t border-[#1f2b45] bg-[#0b1220]">
      <div ref={row} className="flex min-w-0 items-start overflow-x-auto pl-1 pr-3" style={{ scrollbarWidth: 'none' }}>
        <button type="button" data-on={active === WHOLE || undefined} aria-current={active === WHOLE ? 'page' : undefined} title="Everything on one canvas" onClick={() => onOpen(WHOLE)} className={look}>Whole plant</button>
        {sheets.length > 0 && <button type="button" data-on={active === OVERVIEW || undefined} aria-current={active === OVERVIEW ? 'page' : undefined} title="The sheets as blocks" onClick={() => onOpen(OVERVIEW)} className={look}>Overview</button>}
        {sheets.map((s) => editing === s.id ? (
          <input key={s.id} autoFocus aria-label="Sheet name" defaultValue={s.name} maxLength={40} onFocus={(e) => e.target.select()} onBlur={(e) => { onRename(s.id, e.target.value); onEditing(null) }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = s.name; e.currentTarget.blur() } }} className="mx-3 my-1 h-6 w-36 rounded border border-[#93D419] bg-[#0b1220] px-1.5 text-xs text-white focus:outline-none" />
        ) : (
          <span key={s.id} data-on={active === s.id || undefined} className={look} onContextMenu={(e) => { e.preventDefault(); open(s.id, e.currentTarget) }}
            draggable onDragStart={(e) => { e.dataTransfer.setData('text/hc-sheet', s.id); e.dataTransfer.effectAllowed = 'move' }} onDragOver={(e) => { if (e.dataTransfer.types.includes('text/hc-sheet')) e.preventDefault() }}
            onDrop={(e) => { const from = e.dataTransfer.getData('text/hc-sheet'); if (from && from !== s.id) { e.preventDefault(); onPlace(from, sheets.findIndex((q) => q.id === s.id)) } }}>
            <button type="button" aria-current={active === s.id ? 'page' : undefined} title={`${counts[s.id] ?? 0} units. Double-click to rename, drag to reorder`} onClick={() => onOpen(s.id)} onDoubleClick={() => onEditing(s.id)} className="h-full"><span className="max-w-[180px] truncate">{s.name}</span></button>
            {active === s.id && <button type="button" data-sheetmenu aria-label={`Options for ${s.name}`} aria-expanded={menu?.id === s.id} onClick={(e) => (menu ? setMenu(null) : open(s.id, e.currentTarget.parentElement!))} className="-mr-2 ml-1 flex h-6 w-5 items-center justify-center rounded text-[10px] hover:bg-black/10">▾</button>}
          </span>
        ))}
      </div>
      <button type="button" onClick={onAdd} disabled={full} title="Add a sheet for a part of the plant" className="h-8 shrink-0 px-3 text-xs font-semibold text-slate-300 hover:text-[#93D419] disabled:opacity-40">+ Sheet</button>
      {menu && at >= 0 && (
        <div data-sheetmenu role="menu" className="fixed z-50 w-56 -translate-y-full rounded-lg border border-[#2a3a5c] bg-[#0f1a2e] p-1 text-xs text-slate-200 shadow-2xl shadow-black/50" style={{ left: menu.x, top: menu.y - 4 }} onClick={() => setMenu(null)}>
          <button type="button" role="menuitem" className={item} onClick={() => onEditing(menu.id)}>Rename</button>
          <button type="button" role="menuitem" className={item} disabled={at === 0} onClick={() => onPlace(menu.id, at - 1)}>Move left</button>
          <button type="button" role="menuitem" className={item} disabled={at === sheets.length - 1} onClick={() => onPlace(menu.id, at + 1)}>Move right</button>
          <button type="button" role="menuitem" className={item} onClick={() => onRemove(menu.id)}>Remove sheet<span className="block text-[11px] text-slate-400">{sheets.length <= 2 ? 'Back to one whole plant; no unit is deleted.' : `Its units go to ${sheets[at ? at - 1 : 1].name}.`}</span></button>
        </div>
      )}
    </nav>
  )
}
