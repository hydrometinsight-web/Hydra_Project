'use client'

import { useEffect, useState } from 'react'
import { ACID_MINERALS, acidDemand, mineral, type AcidRow } from '@/lib/hydrocore/acid'
import { Num, Big, Note, IsoIn, card, fmt } from './Tools'

const row = (key: string, wt: number): AcidRow => ({ key, wt, react: mineral(key).react })
const EXAMPLE: AcidRow[] = [row('malachite', 0.8), row('chrysocolla', 0.6), row('calcite', 1), row('chlorite', 5), row('biotite', 4), row('goethite', 2)]
const KEY = 'hc-acid-rows-v1'

export default function AcidTool() {
  const [rows, setRows] = useState<AcidRow[]>(EXAMPLE)
  const [ready, setReady] = useState(false)
  const [ore, setOre] = useState(500)
  const [avail, setAvail] = useState(92)
  const [liquor, setLiquor] = useState(1.5)
  const [free, setFree] = useState(5)
  const [credit, setCredit] = useState(0)
  const [strength, setStrength] = useState(98)
  const [price, setPrice] = useState(120)

  // The mineral table takes time to type, so this browser remembers it
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
      if (Array.isArray(saved)) setRows(saved.filter((r) => r && ACID_MINERALS.some((m) => m.key === r.key) && isFinite(r.wt) && isFinite(r.react)))
    } catch { /* ignore */ }
    setReady(true)
  }, [])
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(rows)) } catch { /* ignore */ } }, [rows, ready])

  const r = acidDemand({ rows, liquorPerT: liquor, freeAcid: free, credit, strength, oreTh: ore, availability: avail, price })
  const upd = (i: number, p: Partial<AcidRow>) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const unused = ACID_MINERALS.filter((m) => !rows.some((x) => x.key === m.key))
  const bars = [...r.items.map((i) => ({ name: i.name, v: i.kgT, ore: i.ore })), { name: 'Free acid in liquor', v: r.free, ore: false }].filter((b) => b.v > 0).sort((a, b) => b.v - a.v)
  const top = Math.max(...bars.map((b) => b.v), 1e-9)

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <section className={`${card} flex flex-col gap-4 self-start`}>
        <h2 className="text-sm font-bold">Plant inputs</h2>
        <Num label="Ore rate, dry" unit="t/h" value={ore} onChange={setOre} />
        <Num label="Availability" unit="%" value={avail} onChange={setAvail} max={100} />
        <Num label="Leach liquor" unit="m³/t ore" value={liquor} onChange={setLiquor} />
        <Num label="Free acid at the end of leach" unit="g/L" value={free} onChange={setFree} />
        <Num label="Acid returned in raffinate" unit="kg/t ore" value={credit} onChange={setCredit} />
        <Num label="Acid strength" unit="% H2SO4" value={strength} onChange={setStrength} max={100} />
        <Num label="Acid price, delivered" unit="$/t" value={price} onChange={setPrice} />
        <Note>Example values, price included; replace them with your own.</Note>
      </section>
      <div className="flex min-w-0 flex-col gap-5">
        <section className={`${card} overflow-x-auto`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Ore mineralogy</h2>
            <button type="button" onClick={() => setRows(EXAMPLE)} className="h-8 rounded-lg px-2 text-xs font-semibold text-slate-300 hover:bg-white/5">Reset to example</button>
          </div>
          <table className="w-full min-w-[500px] text-sm">
            <thead><tr className="text-xs text-slate-400"><th className="pb-2 text-left font-semibold">Mineral</th><th className="w-24 pb-2 text-right font-semibold">In ore, wt %</th><th className="w-24 pb-2 pl-2 text-right font-semibold">Reacted, %</th><th className="w-24 pb-2 text-right font-semibold">kg acid/t</th><th className="w-10" /></tr></thead>
            <tbody>
              {r.items.map((x, i) => (
                <tr key={x.key} className="border-t border-[#1f2b45]">
                  <td className="py-2 pr-2"><span className="block text-slate-200">{x.name}</span><span className="block font-mono text-[11px] text-slate-400">{mineral(x.key).formula}</span></td>
                  <td className="py-2"><IsoIn label={`${x.name}, wt %`} value={x.wt} onChange={(v) => upd(i, { wt: Math.min(100, v) })} /></td>
                  <td className="py-2 pl-2"><IsoIn label={`${x.name}, % reacted`} value={x.react} onChange={(v) => upd(i, { react: Math.min(100, v) })} /></td>
                  <td className="py-2 text-right font-mono text-white">{fmt(x.kgT, 1)}</td>
                  <td className="py-2 text-right"><button type="button" aria-label={`Remove ${x.name}`} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className="h-8 w-8 rounded-md text-slate-400 hover:bg-white/5 hover:text-red-300">×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {unused.length > 0 && (
            <select aria-label="Add a mineral" value="" onChange={(e) => e.target.value && setRows((rs) => [...rs, row(e.target.value, 1)])} className="mt-3 h-10 rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm text-white focus:border-[#93D419] focus:outline-none">
              <option value="">+ Add a mineral</option>
              {unused.map((m) => <option key={m.key} value={m.key}>{m.name}, {m.formula}</option>)}
            </select>
          )}
          {r.totalWt > 100 && <p role="alert" className="mt-3 text-sm text-amber-300">The minerals add up to {fmt(r.totalWt, 1)} %, which is more than the ore. Check the wt % column.</p>}
        </section>
        <section className={card}>
          <h2 className="mb-3 text-sm font-bold">Result</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Big label="Acid to buy, 100% H2SO4" value={fmt(r.net, 1)} unit="kg/t ore" accent />
            <Big label="As delivered" value={fmt(r.delivered, 1)} unit="kg/t ore" />
            <Big label="Acid cost" value={fmt(r.costPerT, 2)} unit="$/t ore" />
            <Big label="Per day, running" value={fmt(r.tPerDay, 0)} unit="t/d" />
            <Big label="Per year" value={fmt(r.tPerYear, 0)} unit="t/y" />
            <Big label="Cost per year" value={fmt(r.costPerYear / 1e6, 2)} unit="M$/y" />
          </div>
        </section>
        <section className={card}>
          <h2 className="text-sm font-bold">Where the acid goes, kg/t ore</h2>
          <div className="mb-3 mt-2 flex gap-4 text-xs text-slate-300">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#93D419]" />Copper minerals</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-slate-500" />Gangue and free acid</span>
          </div>
          <div className="flex flex-col gap-2">
            {bars.map((b) => (
              <div key={b.name} className="grid grid-cols-[104px_1fr_44px] sm:grid-cols-[170px_1fr_48px] items-center gap-3 text-xs">
                <span className="text-slate-300">{b.name}</span>
                <span className="h-3"><span className={`block h-full min-w-[2px] rounded-r ${b.ore ? 'bg-[#93D419]' : 'bg-slate-500'}`} style={{ width: `${(b.v / top) * 100}%` }} /></span>
                <span className="text-right font-mono text-white">{fmt(b.v, 1)}</span>
              </div>
            ))}
            {!bars.length && <p className="text-sm text-slate-400">Add a mineral to see its share.</p>}
          </div>
        </section>
        <Note>Each mineral dissolves to sulfates: kg acid/t = 10 · wt% · reacted · mol acid · 98.08 / M. The % reacted values are starting points, not data: silicates depend strongly on grind, temperature, acid and time, so set them from your own leach or bottle-roll test. Acid released when iron or aluminium precipitates, and acid made by sulfide oxidation, are not included; enter them as returned acid.</Note>
      </div>
    </div>
  )
}
