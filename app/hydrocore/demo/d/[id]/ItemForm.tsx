'use client'

// Fields of one symbol. The panel on the right and the card that opens with a right-click use the same ones.
import { useEffect, useState } from 'react'
import { MAX_SIZE, MIN_SIZE, SYM, canSize, canStretch, type DItem, type PropKey } from '@/lib/hydrocore/drawingModel'
import { Btn, Field, inputCls } from './ui'

const PROPS: Record<'equipment' | 'valve' | 'instrument', [PropKey, string, string][]> = {
  equipment: [['size', 'Dimensions', 'e.g. 5.0 m dia × 6 m'], ['capacity', 'Capacity', 'e.g. 120 m³'], ['material', 'Material', 'e.g. 316L'], ['conditions', 'Design conditions', 'e.g. 2 bar g, 95 °C'], ['remark', 'Remark', '']],
  valve: [['size', 'Valve size', 'e.g. DN 100'], ['material', 'Body material', 'e.g. PTFE lined'], ['service', 'Service', 'e.g. Leach slurry'], ['remark', 'Remark', '']],
  instrument: [['capacity', 'Range', 'e.g. 0 to 120 m³/h'], ['service', 'Service', 'e.g. Feed to leach'], ['remark', 'Remark', '']],
}
export const propsFor = (it: DItem) => { const c = SYM[it.sym].cat; return c === 'Valves' ? PROPS.valve : c === 'Instruments' ? PROPS.instrument : c === 'Fittings' || c === 'Annotation' ? [] : PROPS.equipment }
export type Patch = (p: Partial<DItem>, key?: string) => void

export function TagFields({ item, onItem, first }: { item: DItem; onItem: Patch; first?: React.Ref<HTMLInputElement> }) {
  const def = SYM[item.sym]
  if (item.sym === 'text') return <Field label="Text"><textarea value={item.text || ''} onChange={(e) => onItem({ text: e.target.value.slice(0, 300) }, 'text')} rows={3} className={`${inputCls} h-auto py-1.5`} /></Field>
  if (item.sym === 'node') return null
  return (
    <>
      <Field label={def.cat === 'Instruments' && def.inside ? 'Tag (e.g. FIC-101)' : item.sym === 'stream_no' ? 'Stream number' : item.sym === 'offpage' ? 'Connector text' : 'Tag'}><input ref={first} value={item.tag} onChange={(e) => onItem({ tag: e.target.value.slice(0, 40) }, 'tag')} className={inputCls} /></Field>
      {!def.inside && def.cat !== 'Valves' && <Field label="Description"><input value={item.text || ''} onChange={(e) => onItem({ text: e.target.value.slice(0, 120) }, 'text')} placeholder="e.g. Leach tank 1" className={inputCls} /></Field>}
    </>
  )
}

export function DataFields({ item, onItem }: { item: DItem; onItem: Patch }) {
  const put = (k: PropKey, v: string) => { const n = { ...item.props, [k]: v.slice(0, 80) }; if (!v) delete n[k]; onItem({ props: Object.keys(n).length ? n : undefined }, k) }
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
