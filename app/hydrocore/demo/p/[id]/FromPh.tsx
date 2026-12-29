'use client'

// Precipitation figures of a tank, worked out from the liquor that enters it and a pH.
import { useMemo, useState } from 'react'
import type { BalanceResult, Flowsheet, Unit } from '@/lib/hydrocore/flowsheet'
import { inletOf } from '@/lib/hydrocore/blockPh'
import { ALKALI, metalOf } from '@/lib/hydrocore/aqueous'
import { toBlock, treat } from '@/lib/hydrocore/precip'
import { BASES } from '@/lib/hydrocore/unitPars'
import { Opt, type Fmt } from './parts'

export default function FromPh({ unit, fs, result, fmt, onApply }: { unit: Unit; fs: Flowsheet; result: BalanceResult; fmt: Fmt; onApply: (par: Record<string, number>) => void }) {
  const S = unit.equip === 'sulfide_precip', start = S ? 1.5 : 5
  const [on, setOn] = useState(false), [pH, setPH] = useState(start), [dose, setDose] = useState(1.05), [target, setTarget] = useState(''), [fe2, setFe2] = useState(false), [aged, setAged] = useState(false), [done, setDone] = useState(false)
  const q = useMemo(() => (on && result.converged ? inletOf(fs, result, unit, fe2) : undefined), [on, fs, result, unit, fe2])
  // The alkali of the plant: the first one that enters this tank, else the first one that is followed
  const base = fs.components.find((c) => BASES[c.trim()] && ALKALI.some((a) => a.id === c.trim())), al = ALKALI.find((a) => a.id === base?.trim()) ?? ALKALI.find((a) => a.id === 'NaOH')!
  // Sulfide that is not followed as a component is dosed by the need of one metal
  const can = q?.p.metals.filter((m) => metalOf(m.id)!.sulfide) ?? [], aim = can.find((m) => m.id === target) ?? can.find((m) => m.id === 'Cu') ?? can[0], ask = S && !!aim && !q?.p.sGL
  const sGL = ask ? dose * (aim.gl / metalOf(aim.id)!.M) * 32.06 : q?.p.sGL ?? 0
  const r = useMemo(() => {
    if (!q || !q.p.metals.length) return null
    const t = treat({ ...q.p, sGL, aged, alkali: al.id }, { flow: q.aq, pH, purity: 100, util: 100 })
    return { t, b: toBlock(t, fs.components) }
  }, [q, sGL, aged, al.id, pH, fs.components])
  if (!on) return <button type="button" onClick={() => setOn(true)} className="h-9 rounded-md border border-[#93D419]/60 text-xs font-bold text-[#93D419] hover:bg-[#93D419]/10">Work out from pH…</button>
  const g = (v: number) => (v < 0.001 && v > 0 ? '< 0.001' : String(+v.toPrecision(3))), short = r ? (r.t.point.eq / al.eq) * al.M * q!.aq : 0
  return (
    <section aria-label="Work out from pH" className="flex flex-col gap-2.5 rounded-lg border border-[#93D419]/40 p-3 text-xs text-slate-300">
      <div className="flex items-center justify-between"><h3 className="font-semibold text-slate-200">Work out from pH</h3><button type="button" onClick={() => setOn(false)} className="text-slate-400 hover:text-white">Hide</button></div>
      {!r ? <p className="leading-relaxed text-slate-400">{result.converged ? 'No metal that this chemistry knows enters the tank yet. Connect its feed first.' : 'Close the balance first; it uses the liquor that enters this tank.'}</p> : <>
        <div className="grid grid-cols-[1fr_72px] items-center gap-3"><input type="range" aria-label="pH of the tank" min={0.5} max={12} step={0.1} value={pH} onChange={(e) => { setPH(Number(e.target.value)); setDone(false) }} className="h-6 w-full accent-[#93D419]" /><Opt label="pH" value={pH} start={start} min={0.5} max={12} onChange={(v) => { setPH(v ?? start); setDone(false) }} /></div>
        {ask && <div className="grid grid-cols-[1fr_92px_72px] items-center gap-2"><span>Sulfide, × the need of</span><select aria-label="Metal the sulfide is dosed for" value={aim.id} onChange={(e) => { setTarget(e.target.value); setDone(false) }} className="h-8 rounded-md border border-[#1f2b45] bg-[#0b1220] px-1.5 text-white">{can.map((m) => <option key={m.id} value={m.id}>{metalOf(m.id)!.label}</option>)}</select><Opt label="Sulfide dose" value={dose} start={1.05} max={5} onChange={(v) => { setDose(v ?? 1.05); setDone(false) }} /></div>}
        <table className="w-full font-mono"><thead><tr className="font-sans text-[11px] text-slate-400"><th className="pb-1 text-left font-semibold">pH {pH.toFixed(1)}</th><th className="pb-1 text-right font-semibold">In, g/L</th><th className="pb-1 text-right font-semibold">Left, g/L</th><th className="pb-1 text-right font-semibold">Precipitated</th></tr></thead>
          <tbody>{r.t.metals.map((m) => <tr key={m.id} className="border-t border-[#1f2b45]"><td className="py-1 font-sans">{metalOf(m.id)!.label}</td><td className="py-1 text-right">{g(m.inGL)}</td><td className="py-1 text-right">{g(m.outGL)}</td><td className="py-1 text-right font-bold text-white">{m.pct > 99.95 ? '> 99.9' : m.pct.toFixed(1)}%</td></tr>)}</tbody></table>
        <p className="leading-relaxed text-slate-400">{Math.abs(short) < 0.005 * Math.max(1, q!.aq) ? 'The alkali that enters fits this pH.' : short > 0 ? `For this pH the tank needs ${fmt.num(short)} kg/h more ${al.id} than it gets now.` : q!.p.fed ? `The tank gets ${fmt.num(-short)} kg/h more ${al.id} than this pH needs.` : `The liquor is above this pH already. To come down it needs ${fmt.num(r.t.needsAcid)} kg/h ${q!.p.medium === 'chloride' ? 'HCl' : 'H2SO4'}.`}{ask && ` NaHS for this dose: ${fmt.num((sGL / 32.06) * 56.063 * q!.aq)} kg/h.`}{q!.other.length > 0 && ` Not worked out: ${q!.other.join(', ')}.`}</p>
        {r.t.h2sBar > 1e-6 && <p className="leading-relaxed text-amber-200">⚠ This liquor can release toxic H₂S, {r.t.h2sBar >= 0.01 ? 'more than 10,000' : `about ${fmt.num(r.t.h2sBar * 1e6)}`} ppm in a closed space.</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {q!.hasIron && <label className="flex items-center gap-1.5"><input type="checkbox" checked={fe2} onChange={(e) => { setFe2(e.target.checked); setDone(false) }} className="accent-[#93D419]" />Iron is Fe²⁺</label>}
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={aged} onChange={(e) => { setAged(e.target.checked); setDone(false) }} className="accent-[#93D419]" />Aged solids</label>
        </div>
        <button type="button" onClick={() => { onApply(r.b.par); setDone(true) }} className="h-8 rounded-md bg-[#93D419] font-bold text-[#0b1220] hover:brightness-110">Use these figures</button>
        <p role="status" className="leading-relaxed text-slate-500">{done ? <span className="text-[#93D419]">Set below: precipitated, solids formed and acid.</span> : 'Equilibrium, about ±0.3 pH. Co-precipitation comes on top.'}</p>
      </>}
    </section>
  )
}
