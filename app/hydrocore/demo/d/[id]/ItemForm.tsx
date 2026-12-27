'use client'

// Fields of one symbol. The panel on the right and the card that opens with a right-click use the same ones.
import { useEffect, useState } from 'react'
import { MAX_SIZE, MIN_SIZE, SYM, LEGEND_SRC, LIST_SRC, canSize, canStretch, isLegend, type DItem, type PropKey, type TableSrc, type Tbl } from '@/lib/hydrocore/drawingModel'
import { Btn, Field, inputCls } from './ui'

const PROPS: Record<'equipment' | 'valve' | 'instrument' | 'stream', [PropKey, string, string][]> = {
  equipment: [['size', 'Dimensions', 'e.g. 5.0 m dia × 6 m'], ['capacity', 'Capacity', 'e.g. 120 m³'], ['material', 'Material', 'e.g. 316L'], ['conditions', 'Design conditions', 'e.g. 2 bar g, 95 °C'], ['remark', 'Remark', '']],
  valve: [['size', 'Valve size', 'e.g. DN 100'], ['material', 'Body material', 'e.g. PTFE lined'], ['service', 'Service', 'e.g. Leach slurry'], ['remark', 'Remark', '']],
  instrument: [['capacity', 'Range', 'e.g. 0 to 120 m³/h'], ['setpoint', 'Set point', 'e.g. 85 °C'], ['cause', 'Trip: cause', 'e.g. Level high-high'], ['action', 'Trip: action', 'e.g. Close FV-101'], ['service', 'Service', 'e.g. Feed to leach'], ['remark', 'Remark', '']],
  stream: [['flow', 'Total flow, kg/h', 'e.g. 1250'], ['solids', 'Solids, %', 'e.g. 12'], ['temp', 'Temperature, °C', 'e.g. 60'], ['comps', 'Components, kg/h', 'e.g. Ag 1.2, Cu 3.4'], ['remark', 'Remark', '']],
}
export const propsFor = (it: DItem) => { const c = SYM[it.sym].cat; return it.sym === 'stream_no' ? PROPS.stream : c === 'Valves' ? PROPS.valve : c === 'Instruments' ? PROPS.instrument : c === 'Fittings' || c === 'Annotation' ? [] : PROPS.equipment }
export type Patch = (p: Partial<DItem>, key?: string) => void

export const TABLE_NAME: Record<TableSrc, string> = { equipment: 'Equipment', streams: 'Streams', lines: 'Lines', valves: 'Valves', instruments: 'Instruments', interlocks: 'Interlocks', holds: 'Holds', symbols: 'Symbols', bubbles: 'Instrument symbols', linetypes: 'Line types', letters: 'Instrument letters', fluids: 'Fluid codes', materials: 'Pipe material codes', sheets: 'Sheets' }
export function TagFields({ item, onItem, first, codes }: { item: DItem; onItem: Patch; first?: React.Ref<HTMLInputElement>; codes?: string[][] }) {
  const def = SYM[item.sym]
  if (item.sym === 'text') return <Field label="Text"><textarea value={item.text || ''} onChange={(e) => onItem({ text: e.target.value.slice(0, 600) }, 'text')} rows={3} className={`${inputCls} h-auto py-1.5`} /></Field>
  if (item.sym === 'node') return null
  if (item.sym === 'autotable') {
    const t: Tbl = item.tbl ?? { src: 'equipment' }, lg = isLegend(t.src), put = (p: Partial<Tbl>) => { const n = { ...t, ...p }; (Object.keys(n) as (keyof Tbl)[]).forEach((k) => { if (!n[k]) delete n[k] }); onItem({ tbl: n }) }
    return <>
      <Field label="Shows"><select value={t.src} onChange={(e) => { const src = e.target.value as TableSrc, { names: _n, ...r } = t; onItem({ tbl: { ...r, src, ...(isLegend(src) ? { all: true as const, list: true as const } : {}) } }) }} className={inputCls}>{(lg ? LEGEND_SRC : LIST_SRC).map((k) => <option key={k} value={k}>{TABLE_NAME[k]}</option>)}</select></Field>
      {!lg && <Field label="Look"><select value={t.list ? 'list' : 'table'} onChange={(e) => put({ list: e.target.value === 'list' ? true : undefined })} className={inputCls}><option value="list">Plain list</option><option value="table">Table with all columns</option></select></Field>}
      {(t.list || lg) && <Field label="Rows in each column"><input key={t.per} type="number" min={3} max={60} defaultValue={t.per ?? 10} onBlur={(e) => { const v = Math.round(Number(e.target.value)); if (v >= 3 && v <= 60 && v !== t.per) put({ per: v }) }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} className={inputCls} /></Field>}
      {!lg && <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={!!t.all} onChange={(e) => put({ all: e.target.checked ? true : undefined })} className="accent-[#93D419]" /> Include all sheets</label>}
      {['letters', 'fluids', 'materials'].includes(t.src) && codes && codes.length > 0 && <div className="space-y-1.5 border-t border-[#1f2b45] pt-2.5"><div className="text-[11px] font-semibold text-slate-400">Your own wording</div>{codes.map(([c, v]) => <label key={c} className="flex items-center gap-2 text-xs text-slate-300"><span className="w-12 shrink-0 font-semibold">{c}</span><input key={v} defaultValue={v} aria-label={`Meaning of ${c}`} onBlur={(e) => { const x = e.target.value.trim().slice(0, 80); if (x === v) return; const n = { ...t.names, [c]: x }; if (!x) delete n[c]; put({ names: Object.keys(n).length ? n : undefined }) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); (e.target as HTMLInputElement).blur() } }} className={inputCls} /></label>)}</div>}
      <p className="text-[11px] leading-relaxed text-slate-400">Follows the drawing by itself.</p>
    </>
  }
  return (
    <>
      <Field label={def.cat === 'Instruments' && def.inside ? 'Tag (e.g. FIC-101)' : item.sym === 'stream_no' ? 'Stream number' : item.sym === 'offpage' ? 'Connector text' : 'Tag'}><input ref={first} value={item.tag} onChange={(e) => onItem({ tag: e.target.value.slice(0, 40) }, 'tag')} className={inputCls} /></Field>
      {(!def.inside || item.sym === 'stream_no') && def.cat !== 'Valves' && <Field label={item.sym === 'stream_no' ? 'Stream' : 'Description'}><input value={item.text || ''} onChange={(e) => onItem({ text: e.target.value.slice(0, 120) }, 'text')} placeholder={item.sym === 'stream_no' ? 'e.g. Leach slurry' : 'e.g. Leach tank 1'} className={inputCls} /></Field>}
    </>
  )
}

export function DataFields({ item, onItem }: { item: DItem; onItem: Patch }) {
  const put = (k: PropKey, v: string) => { const n = { ...item.props, [k]: v.slice(0, 160) }; if (!v) delete n[k]; onItem({ props: Object.keys(n).length ? n : undefined }, k) }
  return <>{propsFor(item).map(([k, l, ph]) => <Field key={k} label={l}><input value={item.props?.[k] ?? ''} onChange={(e) => put(k, e.target.value)} placeholder={ph} className={inputCls} /></Field>)}</>
}

const pct = (k?: number) => Math.round((k ?? 1) * 100)
/** A percentage that is applied when the field is left or Enter is pressed. */
function Pct({ label, value, onSet }: { label: string; value: number; onSet: (v: number) => void }) {
  const [t, setT] = useState(String(value))
  useEffect(() => setT(String(value)), [value])
  const go = () => { const v = Number(t.replace(',', '.').replace('%', '')); if (Number.isFinite(v) && v > 0) { if (v !== value) onSet(v) } else setT(String(value)) }
  return <Field label={label}><input inputMode="numeric" value={t} onChange={(e) => setT(e.target.value.slice(0, 6))} onBlur={go} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); go() } }} className={inputCls} /></Field>
}

export function SizeBox({ item, same, onSize, onSame, compact }: { item: DItem; same: number; onSize: (sx: number, sy: number, key?: string) => void; onSame: () => void; compact?: boolean }) {
  if (!canSize(item.sym)) return null
  const sx = item.sx ?? 1, sy = item.sy ?? 1, big = Math.max(sx, sy), uneven = sx !== sy
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400"><span>Size on the sheet</span><span className="text-slate-200">{uneven ? `${pct(sx)} × ${pct(sy)}%` : `${pct(sx)}%`}</span></div>
      <input type="range" aria-label="Size on the sheet" min={MIN_SIZE * 100} max={MAX_SIZE * 100} step={5} value={pct(big)} onChange={(e) => { const f = Number(e.target.value) / 100 / big; onSize(sx * f, sy * f, 'size') }} style={{ background: `linear-gradient(to right, #93D419 ${((pct(big) - 50) / 350) * 100}%, rgba(148,163,184,.35) 0)` }}
        className="block h-1.5 w-full cursor-pointer appearance-none rounded-full [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-[#7ab512] [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#7ab512]" />
      {canStretch(item.sym) && !compact && <div className="grid grid-cols-2 gap-2"><Pct label="Width, %" value={pct(sx)} onSet={(v) => onSize(v / 100, sy)} /><Pct label="Height, %" value={pct(sy)} onSet={(v) => onSize(sx, v / 100)} /></div>}
      <div className="flex gap-1.5"><Btn disabled={sx === 1 && sy === 1} onClick={() => onSize(1, 1)}>Reset</Btn>{same > 1 && <Btn onClick={onSame} title={`Gives all ${same} symbols of this type on the sheet the same size`}>Same for all {same}</Btn>}</div>
    </div>
  )
}
