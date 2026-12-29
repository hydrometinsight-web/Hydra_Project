'use client'

import { useState } from 'react'
import { sxPlan, type SxPlan } from '@/lib/hydrocore/sxCircuit'

export type AqueousSource = { key: string; unit: string; port: number; label: string; flow?: number; holds?: string[] }
const field = 'h-9 w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-2.5 text-sm text-white focus:border-[#93D419] focus:outline-none'

function N({ label, value, onChange, int }: { label: string; value: number; onChange: (v: number) => void; int?: [number, number] }) {
  const [t, setT] = useState(String(value)), [was, setWas] = useState(value)
  if (value !== was) { setWas(value); if (Number(t.replace(',', '.')) !== value) setT(String(value)) }
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-slate-300">{label}
      <input inputMode="decimal" value={t} onChange={(e) => { setT(e.target.value); const v = Number(e.target.value.replace(',', '.')); if (e.target.value !== '' && isFinite(v) && v >= 0) onChange(int ? Math.min(int[1], Math.max(int[0], Math.round(v))) : v) }} className={`${field} text-right font-mono`} />
    </label>
  )
}

/** Extraction, scrub and strip at a glance: one square for each stage. */
function Sketch({ p }: { p: SxPlan }) {
  const parts = [['Extraction', p.extraction, '#38bdf8'], ...(p.scrub ? [['Scrub', p.scrub, '#fbbf24']] : []), ['Strip', p.strip, '#93D419']] as [string, number, string][], cell = 15
  let x = 8
  return (
    <svg viewBox="0 0 330 92" role="img" aria-label={parts.map(([t, n]) => `${t} ${n} stages`).join(', ')} className="block w-full">
      <path d="M8 24H322" stroke="#f97316" strokeWidth="2.5" /><path d="M322 24l-9-4v8z" fill="#f97316" /><text x="8" y="14" fontSize="10.5" fill="#94a3b8">organic, back through its tank</text>
      {parts.map(([t, n, c]) => { const w = Math.max(74, Math.min(n, 6) * cell + 14), x0 = x; x += w + 22; return (
        <g key={t}><rect x={x0} y="32" width={w} height="26" rx="5" fill="none" stroke={c} strokeWidth="1.5" />{Array.from({ length: Math.min(n, 6) }, (_, i) => <rect key={i} x={x0 + 7 + i * cell} y="38" width="11" height="14" rx="2" fill={c} />)}<text x={x0 + w / 2} y="73" fontSize="11" fontWeight="600" fill="#cbd5e1" textAnchor="middle">{t}</text><text x={x0 + w / 2} y="86" fontSize="10.5" fill="#94a3b8" textAnchor="middle">{n} {n === 1 ? 'stage' : 'stages'}</text></g>) })}
    </svg>
  )
}

export default function SxCircuitDialog({ metals, sources, ownSheet, onAdd, onClose }: { ownSheet: boolean; metals: string[]; sources: AqueousSource[]; onAdd: (p: SxPlan, own: boolean) => string | null; onClose: () => void }) {
  const [p, setP] = useState<SxPlan>(() => sxPlan(metals[0] ?? 'Cu')), [err, setErr] = useState(''), [own, setOwn] = useState(ownSheet)
  const set = (v: Partial<SxPlan>) => { setP({ ...p, ...v }); setErr('') }
  const from = sources.find((s) => p.from && s.unit === p.from.unit && s.port === p.from.port)
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <form role="dialog" aria-modal="true" aria-label="Add an SX circuit" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }} onSubmit={(e) => { e.preventDefault(); setErr(onAdd(p, own) ?? '') }} className="flex w-[380px] max-w-full flex-col gap-4 rounded-xl border border-[#2a3a5c] bg-[#0f1a2e] p-5 shadow-2xl shadow-black/50">
        <div><h2 className="text-base font-bold text-white">Add an SX circuit</h2><p className="mt-1 text-xs leading-relaxed text-slate-400">The blocks come connected, with starting figures that close. Change them afterwards in each block.</p></div>
        <Sketch p={p} />
        <div className="grid grid-cols-3 gap-3">
          <N label="Extraction" value={p.extraction} int={[1, 30]} onChange={(extraction) => set({ extraction })} />
          <N label="Scrub, 0 = none" value={p.scrub} int={[0, 30]} onChange={(scrub) => set({ scrub })} />
          <N label="Strip" value={p.strip} int={[1, 30]} onChange={(strip) => set({ strip })} />
        </div>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-300">Aqueous comes from
          <select value={from?.key ?? ''} onChange={(e) => { const s = sources.find((x) => x.key === e.target.value); set({ from: s ? { unit: s.unit, port: s.port } : null, ...(s?.flow ? { aqueous: Number(s.flow.toPrecision(4)) } : {}) }) }} className={field}>
            <option value="">A new feed</option>{sources.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <div className={`grid gap-3 ${p.from ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-300">Metal<input autoFocus value={p.metal} list="sx-metals" maxLength={12} onChange={(e) => set({ metal: e.target.value })} className={field} /><datalist id="sx-metals">{metals.map((m) => <option key={m} value={m} />)}</datalist></label>
          <N label="Aqueous, m³/h" value={p.aqueous} onChange={(aqueous) => set({ aqueous })} />
          {!p.from && <N label="Metal, g/L" value={p.conc} onChange={(conc) => set({ conc })} />}
          <N label="O/A" value={p.oa} onChange={(oa) => set({ oa })} />
        </div>
        {from?.holds && p.metal.trim() && !from.holds.includes(p.metal.trim()) && <p className="text-xs leading-relaxed text-amber-200">This stream holds no {p.metal.trim()} yet. Add it to the feed of the plant afterwards, or the circuit has nothing to extract.</p>}
        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} className="accent-[#93D419]" />Put it on a sheet of its own</label>
        {err && <p role="alert" className="text-xs text-red-300">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="h-9 rounded-md px-3 text-sm text-slate-300 hover:bg-white/10">Cancel</button><button type="submit" className="h-9 rounded-md bg-[#93D419] px-4 text-sm font-bold text-[#0b1220] hover:brightness-110">Add circuit</button></div>
      </form>
    </div>
  )
}
