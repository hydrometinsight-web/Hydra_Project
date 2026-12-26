'use client'

import { useState } from 'react'
import { CAT_TAB, SYM_CATS, type Block, type Clip, type CustomSym, type DrawingKind, type SymCat, type SymDef } from '@/lib/hydrocore/drawingModel'
import { readyBlocks } from '@/lib/hydrocore/drawingOps'
import { SYM, itemBox } from '@/lib/hydrocore/drawingModel'
import { INK, SymbolShape } from './Symbols'
import { LINE_STYLE, pathOf } from './SheetParts'
import { Btn, thinScroll } from './ui'

type Tab = SymCat | 'mine' | 'blocks'

function Thumb({ s }: { s: SymDef }) {
  const k = Math.min(36 / s.w, 36 / s.h, 1)
  return (
    <svg width={44} height={40} viewBox={`${-(44 / k - s.w) / 2} ${-(40 / k - s.h) / 2} ${44 / k} ${40 / k}`} aria-hidden="true">
      {s.id === 'text' ? <text x={10} y={15} fontSize={14} fill={INK}>Aa</text> : <SymbolShape id={s.id} tag={s.prefix ? `${s.prefix}-101` : s.id === 'stream_no' ? '1' : 'TO'} />}
    </svg>
  )
}
export function ClipThumb({ clip }: { clip: Clip }) {
  const xs = [...clip.items.flatMap((i) => { const b = itemBox(i); return [b.x, b.x + b.w] }), ...clip.lines.flatMap((l) => l.pts.map((p) => p.x))], ys = [...clip.items.flatMap((i) => { const b = itemBox(i); return [b.y, b.y + b.h] }), ...clip.lines.flatMap((l) => l.pts.map((p) => p.y))]
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y
  return (
    <svg className="h-16 w-full" viewBox={`${x - 8} ${y - 8} ${w + 16} ${h + 16}`} aria-hidden="true">
      {clip.lines.map((l) => <path key={l.id} d={pathOf(l.pts)} fill="none" stroke={INK} strokeWidth={LINE_STYLE[l.kind].w} strokeDasharray={LINE_STYLE[l.kind].dash} />)}
      {clip.items.map((i) => { const s = SYM[i.sym]; return <g key={i.id} transform={`translate(${i.x} ${i.y})${i.rot ? ` rotate(${i.rot} ${s.w / 2} ${s.h / 2})` : ''}`}><SymbolShape id={i.sym} tag={i.tag} /></g> })}
    </svg>
  )
}

export default function Palette({ kind, symbols, mine, blocks, onPick, onBlock, onDraw, onEdit, onDelete, onDeleteBlock }: {
  kind: DrawingKind; symbols: SymDef[]; mine: CustomSym[]; blocks: Block[]
  onPick: (id: string) => void; onBlock: (c: Clip) => void; onDraw: () => void; onEdit: (c: CustomSym) => void; onDelete: (id: string) => void; onDeleteBlock: (id: string) => void
}) {
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<Tab>('Vessels & tanks')
  const [sure, setSure] = useState('')
  const cats = SYM_CATS.filter((c) => symbols.some((s) => s.cat === c)), ql = q.trim().toLowerCase()
  const all: SymDef[] = [...symbols, ...mine], hit = (s: SymDef) => s.label.toLowerCase().includes(ql) || s.cat.toLowerCase().includes(ql) || (s.prefix || '').toLowerCase() === ql
  const list = ql ? all.filter(hit) : symbols.filter((s) => s.cat === tab)
  const cls = (on: boolean) => `h-7 truncate rounded-md px-1 text-[10.5px] font-semibold ${on ? 'bg-[#93D419] text-[#0b1220]' : 'border border-[#1f2b45] text-slate-400 hover:border-slate-500 hover:text-white'}`
  const tile = (s: SymDef) => (
    <button key={s.id} type="button" title={`${s.label}${s.shapes ? '' : ` · ${CAT_TAB[s.cat].std.split(' · ')[0]}`}`} draggable
      onDragStart={(e) => { e.dataTransfer.setData('text/hc-sym', s.id); e.dataTransfer.effectAllowed = 'copy' }} onClick={() => onPick(s.id)}
      className="flex w-full flex-col items-center gap-1 rounded-lg border border-[#1f2b45] bg-white p-1.5 hover:border-[#93D419]">
      <Thumb s={s} /><span className="line-clamp-2 text-center text-[9.5px] leading-tight text-slate-700">{s.label}</span>
    </button>
  )
  const ready = readyBlocks().filter((b) => kind === 'pid' || b.kind === 'pfd').sort((a, b) => (a.kind === kind ? 0 : 1) - (b.kind === kind ? 0 : 1))
  const usable = blocks.filter((b) => kind === 'pid' || b.kind === 'pfd')
  const del = (id: string, go: () => void) => sure === id
    ? <span className="flex items-center gap-1 text-[10.5px] text-slate-200">Delete?<button type="button" onClick={() => { go(); setSure('') }} className="font-bold text-red-300">Yes</button><button type="button" onClick={() => setSure('')}>No</button></span>
    : <button type="button" onClick={() => setSure(id)} className="text-[10.5px] text-slate-400 hover:text-red-300">Delete</button>
  return (
    <aside className="hidden min-h-0 flex-col border-r border-[#1f2b45] bg-[#0b1220] lg:flex">
      <div className="space-y-2 p-3 pb-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all symbols…" aria-label="Search symbols" className="h-8 w-full rounded-md border border-[#1f2b45] bg-[#111c33] px-2 text-xs text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none" />
        <div role="tablist" aria-label="Symbol groups" className="grid grid-cols-3 gap-1">
          {cats.map((c) => <button key={c} type="button" role="tab" aria-selected={!ql && c === tab} title={`${c} (${symbols.filter((s) => s.cat === c).length})`} onClick={() => { setTab(c); setQ('') }} className={cls(!ql && c === tab)}>{CAT_TAB[c].short}</button>)}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button type="button" role="tab" aria-selected={!ql && tab === 'mine'} onClick={() => { setTab('mine'); setQ('') }} className={cls(!ql && tab === 'mine')}>My symbols{mine.length ? ` ${mine.length}` : ''}</button>
          <button type="button" role="tab" aria-selected={!ql && tab === 'blocks'} onClick={() => { setTab('blocks'); setQ('') }} className={cls(!ql && tab === 'blocks')}>Blocks</button>
        </div>
      </div>
      <div className="mx-3 mb-2 rounded-md bg-[#1a2744] px-2 py-1.5 text-[10px] leading-snug text-slate-400">
        {ql ? `${list.length} result${list.length === 1 ? '' : 's'} across all groups` : tab === 'mine' ? 'Symbols you drew. They are available in all your drawings.' : tab === 'blocks' ? 'Click to place. Tags get the next free number.' : <><b className="text-slate-300">{tab}</b> · {CAT_TAB[tab].std}</>}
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
          <div className="grid grid-cols-3 gap-1.5">{list.map(tile)}{!list.length && <p className="col-span-3 px-1 py-4 text-center text-xs text-slate-500">No symbols match.</p>}</div>
        )}
      </div>
    </aside>
  )
}
