'use client'

import { useEffect, useRef, useState } from 'react'
import { CAT_TAB, HYDRO_SUBS, SYM_CATS, type Block, type Clip, type CustomSym, type DrawingKind, type SymCat, type SymDef } from '@/lib/hydrocore/drawingModel'
import { readyBlocks } from '@/lib/hydrocore/drawingOps'
import { itemBox } from '@/lib/hydrocore/drawingModel'
import { INK, PlacedSymbol, SymbolShape } from './Symbols'
import { Icon, type IconName } from './icons'
import { LINE_STYLE, pathOf } from './SheetParts'
import { Btn, thinScroll } from './ui'

type Tab = SymCat | 'mine' | 'blocks' | 'search'
const ICON: Record<SymCat, IconName> = { 'Vessels & tanks': 'vessels', 'Separation': 'separation', 'Size reduction & handling': 'solids', 'Hydromet units': 'hydromet', 'Pumps & machines': 'pumps', 'Heat transfer': 'heat', 'Valves': 'valves', 'Instruments': 'instruments', 'Fittings': 'fittings', 'Annotation': 'notes' }

export function Thumb({ s, big }: { s: SymDef; big?: boolean }) {
  const W = big ? 88 : 44, H = big ? 62 : 40, k = Math.min((W - 8) / s.w, (H - 4) / s.h, 1)
  return (
    <svg width={W} height={H} viewBox={`${-(W / k - s.w) / 2} ${-(H / k - s.h) / 2} ${W / k} ${H / k}`} aria-hidden="true">
      {s.id === 'text' ? <text x={10} y={15} fontSize={14} fill={INK}>Aa</text> : <SymbolShape id={s.id} tag={s.prefix ? `${s.prefix}-101` : s.id === 'stream_no' ? '1' : 'TO'} />}
    </svg>
  )
}
export function ClipThumb({ clip }: { clip: Clip }) {
  const xs = [...clip.items.flatMap((i) => { const b = itemBox(i); return [b.x, b.x + b.w] }), ...clip.lines.flatMap((l) => l.pts.map((p) => p.x))], ys = [...clip.items.flatMap((i) => { const b = itemBox(i); return [b.y, b.y + b.h] }), ...clip.lines.flatMap((l) => l.pts.map((p) => p.y))]
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y
  return (
    <svg className={w > 420 || h > 260 ? 'h-28 w-full [&_*]:[stroke-width:0.9px] [&_*]:[vector-effect:non-scaling-stroke] [&_text]:hidden' : 'h-16 w-full'} viewBox={`${x - 8} ${y - 8} ${w + 16} ${h + 16}`} aria-hidden="true">
      {clip.lines.map((l) => <path key={l.id} d={pathOf(l.pts)} fill="none" stroke={INK} strokeWidth={LINE_STYLE[l.kind].w} strokeDasharray={LINE_STYLE[l.kind].dash} />)}
      {clip.items.map((i) => <PlacedSymbol key={i.id} it={i} />)}
    </svg>
  )
}

export default function Palette({ open, pinned, onOpen, onPinned, kind, symbols, mine, blocks, onPick, onBlock, onDraw, onEdit, onDelete, onDeleteBlock }: {
  /** The symbol panel beside the group strip: closed, over the sheet, or pinned next to it. */
  open: boolean; pinned: boolean; onOpen: (on: boolean) => void; onPinned: (on: boolean) => void
  kind: DrawingKind; symbols: SymDef[]; mine: CustomSym[]; blocks: Block[]
  onPick: (id: string) => void; onBlock: (c: Clip) => void; onDraw: () => void; onEdit: (c: CustomSym) => void; onDelete: (id: string) => void; onDeleteBlock: (id: string) => void
}) {
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<Tab>('Hydromet units')
  const [sure, setSure] = useState('')
  const find = useRef<HTMLInputElement>(null)
  useEffect(() => { if (open && tab === 'search') find.current?.focus() }, [open, tab])
  const pick = (t: Tab) => { if (open && !pinned && t === tab && !q) { onOpen(false); return } setTab(t); setQ(''); onOpen(true) }
  const cats = SYM_CATS.filter((c) => symbols.some((s) => s.cat === c)), ql = q.trim().toLowerCase()
  const all: SymDef[] = [...symbols, ...mine], words = ql.split(/[\s-]+/).filter(Boolean), hit = (s: SymDef) => { const t = `${s.label} ${s.sub ?? ''} ${s.cat}`.toLowerCase(); return words.every((w) => t.includes(w)) } ; const byPrefix = (s: SymDef) => (s.prefix || '').toLowerCase() === ql
  const list = ql ? all.filter((s) => hit(s) || byPrefix(s)) : tab === 'search' ? all : symbols.filter((s) => s.cat === tab)
  const strip = (t: Tab, icon: IconName, text: string, label: string) => { const on = open && !ql && t === tab; return (
    <button key={t} type="button" role="tab" aria-selected={on} aria-label={label} title={label} onClick={() => pick(t)}
      className={`flex w-full flex-col items-center gap-0.5 rounded-lg py-1 text-[9.5px] font-semibold leading-tight tracking-tight ${on ? 'bg-[#1a2744] text-[#93D419]' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}><Icon n={icon} s={18} />{text}</button>) }
  const tile = (s: SymDef, big?: boolean) => (
    <button key={s.id} type="button" title={`${s.label}${s.shapes ? '' : ` · ${CAT_TAB[s.cat].std.split(' · ')[0]}`}`} draggable
      onDragStart={(e) => { e.dataTransfer.setData('text/hc-sym', s.id); e.dataTransfer.effectAllowed = 'copy' }} onClick={() => onPick(s.id)}
      className="flex w-full flex-col items-center gap-1 rounded-lg border border-[#1f2b45] bg-white p-1.5 hover:border-[#93D419]">
      <Thumb s={s} big={big} /><span className="line-clamp-2 text-center text-[9.5px] leading-tight text-slate-700">{s.label}</span>
    </button>
  )
  const ready = readyBlocks().filter((b) => kind === 'pid' || b.kind === 'pfd').sort((a, b) => (a.kind === kind ? 0 : 1) - (b.kind === kind ? 0 : 1))
  const usable = blocks.filter((b) => kind === 'pid' || b.kind === 'pfd')
  const del = (id: string, go: () => void) => sure === id
    ? <span className="flex items-center gap-1 text-[10.5px] text-slate-200">Delete?<button type="button" onClick={() => { go(); setSure('') }} className="font-bold text-red-300">Yes</button><button type="button" onClick={() => setSure('')}>No</button></span>
    : <button type="button" onClick={() => setSure(id)} className="text-[10.5px] text-slate-400 hover:text-red-300">Delete</button>
  return (
    <div className="relative z-20 hidden min-h-0 lg:flex">
    <div role="tablist" aria-label="Symbol groups" aria-orientation="vertical" className="flex w-[62px] shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-[#1f2b45] bg-[#0b1220] p-1" style={{ scrollbarWidth: 'none' }}>
      {strip('search', 'search', 'Search', 'Search all symbols')}
      {cats.map((c) => strip(c, ICON[c], CAT_TAB[c].short, `${c} (${symbols.filter((s) => s.cat === c).length})`))}
      {strip('mine', 'draw', 'Mine', 'My symbols')}
      {strip('blocks', 'blocks', 'Blocks', 'Blocks')}
    </div>
    {open && <aside aria-label="Symbols" className={`flex w-[228px] min-h-0 flex-col border-r border-[#1f2b45] bg-[#0b1220] ${pinned ? '' : 'absolute bottom-9 left-[62px] top-[77px] border-t shadow-2xl'}`}>
      <div className="space-y-2 p-3 pb-2">
        <div className="flex items-center gap-1"><span className="min-w-0 flex-1 truncate text-[13px] font-bold text-white">{ql || tab === 'search' ? 'All symbols' : tab === 'mine' ? 'My symbols' : tab === 'blocks' ? 'Blocks' : tab}</span>
          <button type="button" aria-pressed={pinned} title={pinned ? 'Unpin: open over the sheet only when needed' : 'Pin beside the sheet'} aria-label="Pin the symbol panel" onClick={() => onPinned(!pinned)} className={`flex h-7 w-7 items-center justify-center rounded-md hover:bg-white/10 ${pinned ? 'text-[#93D419]' : 'text-slate-400'}`}><Icon n="pin" /></button>
          <button type="button" aria-label="Close the symbol panel" onClick={() => onOpen(false)} className="h-7 w-7 rounded-md text-base text-slate-300 hover:bg-white/10">×</button></div>
        <input ref={find} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { if (q) setQ(''); else onOpen(false) } }} placeholder="Search all symbols…" aria-label="Search symbols" className="h-8 w-full rounded-md border border-[#1f2b45] bg-[#111c33] px-2 text-xs text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none" />
      </div>
      <div className="mx-3 mb-2 text-[10.5px] leading-snug text-slate-400">
        {ql ? `${list.length} result${list.length === 1 ? '' : 's'} across all groups` : tab === 'search' ? `${all.length} symbols. Click to place, or drag onto the sheet.` : tab === 'mine' ? 'Symbols you drew. They are available in all your drawings.' : tab === 'blocks' ? 'Click to place. Tags get the next free number.' : CAT_TAB[tab].std}
      </div>
      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto px-2 pb-3" style={thinScroll}>
        {!ql && tab === 'mine' ? (
          <div className="space-y-2">
            <Btn wide accent onClick={onDraw}>+ Draw symbol</Btn>
            <div className="grid grid-cols-2 gap-1.5">
              {mine.map((s) => <div key={s.id}>{tile(s)}<div className="flex justify-center gap-3 py-1"><button type="button" onClick={() => onEdit(s)} className="text-[10.5px] text-slate-400 hover:text-white">Edit</button>{del(s.id, () => onDelete(s.id))}</div></div>)}
            </div>
            {!mine.length && <p className="px-1 py-2 text-xs leading-relaxed text-slate-400">Equipment that is not in the groups can be drawn here, taken from a ready symbol, or imported from an SVG file.</p>}
          </div>
        ) : !ql && tab === 'blocks' ? (
          <div className="space-y-1.5">
            {usable.length > 0 && <p className="px-1 pt-1 text-[11px] font-semibold text-slate-300">My blocks</p>}
            {usable.map((b) => <div key={b.id}><button type="button" onClick={() => onBlock(b.clip)} className="w-full rounded-lg border border-[#1f2b45] bg-white p-1.5 hover:border-[#93D419]"><ClipThumb clip={b.clip} /><span className="block text-center text-[10.5px] text-slate-700">{b.name}</span></button><div className="py-0.5 text-center">{del(b.id, () => onDeleteBlock(b.id))}</div></div>)}
            <p className="px-1 pt-1 text-[11px] font-semibold text-slate-300">Ready blocks</p>
            {ready.map((b) => <button key={b.id} type="button" onClick={() => onBlock(b.clip)} className="w-full rounded-lg border border-[#1f2b45] bg-white p-1.5 hover:border-[#93D419]"><ClipThumb clip={b.clip} /><span className="block text-center text-[10.5px] text-slate-700">{b.name}</span></button>)}
            <p className="px-1 pt-1 text-[11px] leading-relaxed text-slate-400">To keep your own, select symbols on the sheet and press Save as block.</p>
          </div>
        ) : (
          tab === 'Hydromet units' && !ql ? <div className="space-y-3">{HYDRO_SUBS.map((h) => <section key={h}><h3 className="mb-1.5 px-1 text-[11px] font-semibold text-slate-300">{h}</h3><div className="grid grid-cols-2 gap-1.5">{list.filter((s) => s.sub === h).map((s) => tile(s, true))}</div></section>)}</div>
          : <div className="grid grid-cols-3 gap-1.5">{list.map((s) => tile(s))}{!list.length && <p className="col-span-3 px-1 py-4 text-center text-xs text-slate-400">No symbols match.</p>}</div>
        )}
      </div>
    </aside>}
    </div>
  )
}
