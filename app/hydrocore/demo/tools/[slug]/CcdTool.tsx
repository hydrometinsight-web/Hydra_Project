'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSaved } from '../../calc/store'
import { ccd, costByStages, stagesFor, thickenerSize, washFor, MAX_STAGES, type CcdInput } from '@/lib/hydrocore/ccd'
import { Num, Big, Note, card, fmt, fmtS } from './Tools'
import CcdCircuit from './CcdCircuit'

type Solute = { name: string; gl: number; wash: number }
const field = 'h-10 w-full rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm text-white focus:border-[#93D419] focus:outline-none'
const EXAMPLES = [
  { t: 'Copper leach', sym: 'Cu', solids: 100, feedCw: 35, ufCw: 50, ufLast: 55, sg: 1.05, metal: 5, n: 5, wr: 2, mix: 95, target: 99, price: 9000, loading: 0.5, others: [{ name: 'H2SO4', gl: 8, wash: 0 }, { name: 'Fe', gl: 2, wash: 0 }] },
  { t: 'Nickel laterite', sym: 'Ni', solids: 200, feedCw: 30, ufCw: 42, ufLast: 45, sg: 1.1, metal: 5, n: 7, wr: 2.5, mix: 92, target: 99, price: 15000, loading: 0.2, others: [{ name: 'Co', gl: 0.4, wash: 0 }, { name: 'H2SO4', gl: 35, wash: 0 }, { name: 'Mg', gl: 8, wash: 0 }] },
  { t: 'Zinc residue', sym: 'Zn', solids: 12, feedCw: 20, ufCw: 45, ufLast: 50, sg: 1.2, metal: 120, n: 4, wr: 3, mix: 95, target: 99.5, price: 2800, loading: 0.15, others: [{ name: 'Cd', gl: 0.5, wash: 0 }] },
]

function Cell({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const [t, setT] = useState(String(value))
  const read = (x: string) => Number(x.replace(',', '.'))
  useEffect(() => { if (read(t) !== value) setT(String(value)) }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return <input aria-label={label} inputMode="decimal" value={t} onChange={(e) => { setT(e.target.value); const v = read(e.target.value); if (isFinite(v) && v >= 0) onChange(v) }} className={`${field} px-2 text-right font-mono`} />
}

/** Soluble loss against wash ratio on a log scale, for one thickener fewer, this number, and one more. */
function LossChart({ p, n, target }: { p: CcdInput; n: number; target: number }) {
  const X0 = 52, X1 = 500, Y0 = 200, Y1 = 14, xm = Math.max(4, Math.ceil(p.washRatio * 1.4))
  const now = ccd(p, n), want = Math.max(100 - target, 1e-4)
  const lo = Math.floor(Math.log10(Math.max(1e-4, Math.min(want, now.ok ? now.lossPct : 1) * 0.4))), hi = 2
  const x = (v: number) => X0 + (v / xm) * (X1 - X0), y = (v: number) => Y0 - ((Math.log10(v) - lo) / (hi - lo)) * (Y0 - Y1)
  const line = (k: number) => { let d = ''; for (let i = 0; i <= 90; i++) { const w = (xm * i) / 90, r = ccd({ ...p, washRatio: w }, k); if (r.ok && r.lossPct <= 100 && r.lossPct >= 10 ** lo) d += `${d ? 'L' : 'M'}${x(w).toFixed(1)} ${y(r.lossPct).toFixed(1)}` } return d }
  const ks = [n - 1, n, n + 1].filter((k) => k >= 1 && k <= MAX_STAGES)
  return (
    <svg data-loss viewBox="0 0 590 246" role="img" aria-label="Soluble loss against wash ratio" className="mx-auto block w-full max-w-[680px]">
      {Array.from({ length: hi - lo + 1 }, (_, i) => 10 ** (lo + i)).map((v) => <g key={v}><path d={`M${X0} ${y(v)}H${X1}`} stroke="#1f2b45" /><text x={X0 - 7} y={y(v) + 4} fontSize="11.5" fill="#94a3b8" textAnchor="end">{v}%</text></g>)}
      {Array.from({ length: Math.floor(xm) + 1 }, (_, i) => i).filter((i) => xm <= 8 || i % 2 === 0).map((i) => <text key={i} x={x(i)} y={Y0 + 17} fontSize="11.5" fill="#94a3b8" textAnchor="middle">{i}</text>)}
      <text x={X1} y={Y0 + 35} fontSize="12" fill="#94a3b8" textAnchor="end">wash ratio, m³ per m³ underflow liquor</text><text x={X0} y={Y0 + 35} fontSize="12" fill="#94a3b8">soluble loss</text>
      <path d={`M${X0} ${y(want)}H${X1}`} stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="5 4" /><text x={X0 + 6} y={y(want) - 5} fontSize="11.5" fontWeight="700" fill="#cbd5e1">target {fmt(target, 2)}%</text>
      {ks.map((k, i) => { const e = ccd({ ...p, washRatio: xm }, k), ey = y(Math.min(100, Math.max(10 ** lo, e.lossPct))); return <g key={k}><path d={line(k)} fill="none" stroke={k === n ? '#93D419' : '#94a3b8'} strokeWidth={k === n ? 3 : 1.5} /><text x={X1 + 7} y={Math.min(Y0 - (ks.length - 1 - i) * 15, ey) + 4} fontSize="12" fontWeight={k === n ? 700 : 400} fill={k === n ? '#93D419' : '#94a3b8'}>{k} {k === 1 ? 'thickener' : 'thickeners'}</text></g> })}
      {now.ok && now.lossPct >= 10 ** lo && now.lossPct <= 100 && <circle cx={x(p.washRatio)} cy={y(now.lossPct)} r="5.5" fill="#93D419" stroke="#0b1220" strokeWidth="2" />}
    </svg>
  )
}

export default function CcdTool() {
  const [sym, setSym] = useSaved('sym', 'Cu')
  const [solids, setSolids] = useSaved('solids', 100)
  const [feedCw, setFeedCw] = useSaved('feedCw', 35)
  const [ufCw, setUfCw] = useSaved('ufCw', 50)
  const [ufLast, setUfLast] = useSaved('ufLast', 0)
  const [sg, setSg] = useSaved('sg', 1.05)
  const [metal, setMetal] = useSaved('metal', 5)
  const [washC, setWashC] = useSaved('washC', 0)
  const [others, setOthers] = useSaved<Solute[]>('others', [])
  const [n, setN] = useSaved('n', 5)
  const [wr, setWr] = useSaved('wr', 2)
  const [mix, setMix] = useSaved('mix', 95)
  const [target, setTarget] = useSaved('target', 99)
  const [avail, setAvail] = useSaved('avail', 92)
  const [price, setPrice] = useSaved('price', 9000)
  const [loading, setLoading] = useSaved('loading', 0.5)
  const [rise, setRise] = useSaved('rise', 5)
  const [perCcd, setPerCcd] = useSaved('perCcd', 400)

  const stages = Math.min(MAX_STAGES, Math.max(1, Math.round(n))), hours = 8760 * (avail / 100), name = sym.trim() || 'Metal'
  const input: CcdInput = useMemo(() => ({ solidsTh: solids, feedSolids: feedCw, ufSolids: ufCw, ufLast, liquorSg: sg, feedGL: metal, washGL: washC, washRatio: wr, mixing: mix }), [solids, feedCw, ufCw, ufLast, sg, metal, washC, wr, mix])
  const r = useMemo(() => ccd(input, stages), [input, stages])
  const cost = useMemo(() => costByStages(input, hours, price, perCcd * 1000), [input, hours, price, perCcd])
  const need = useMemo(() => stagesFor(input, target), [input, target]), wash = useMemo(() => washFor(input, stages, target), [input, stages, target])
  const lossTy = (r.lossKgH * hours) / 1000
  const size = r.ok ? r.stages.map((s) => thickenerSize(solids, s.overflowM3h, loading, rise)) : []
  const big = size.reduce((a, s) => (s.diameter > a.diameter ? s : a), size[0])
  const maxTotal = Math.max(...cost.rows.filter((c) => c.ok).map((c) => c.total), 1e-9)
  const table = r.ok ? [{ name, gl: metal, wash: washC }, ...others.filter((o) => o.name.trim() && o.gl > 0)].map((o) => ({ ...o, r: ccd({ ...input, feedGL: o.gl, washGL: o.wash }, stages) })) : []
  const reached = r.ok && r.recovery >= target
  const notes: string[] = []
  if (r.ok) {
    const back = r.stages.map((s) => s.overflowM3h / s.underflowM3h)
    if (stages > 1 && Math.min(...back.slice(1), r.wash / r.ufLiquor) < 1) notes.push('Less overflow than underflow liquor in part of the row. More thickeners then help little; raise the wash ratio first.')
    if (r.plsFlow / r.feedLiquor > 1.8) notes.push(`The wash dilutes the leach liquor ${fmt(r.plsFlow / r.feedLiquor, 1)} times. Check that the next step can take the larger flow and the lower grade.`)
    if (washC > 0) notes.push(`The loss includes ${name} that came with the wash. Even with many thickeners the residue liquor cannot go below the wash, ${fmt(washC, 2)} g/L.`)
    if (ufCw > 60 || ufLast > 65) notes.push('Such a dense underflow needs a paste thickener or a filter. Confirm it with settling tests.')
    if (big && big.diameter > 60) notes.push(`${fmt(big.diameter, 0)} m is a very large thickener. Consider parallel rows or a higher solids loading.`)
  }
  const load = (e: (typeof EXAMPLES)[number]) => { setSym(e.sym); setSolids(e.solids); setFeedCw(e.feedCw); setUfCw(e.ufCw); setUfLast(e.ufLast); setSg(e.sg); setMetal(e.metal); setWashC(0); setOthers(e.others); setN(e.n); setWr(e.wr); setMix(e.mix); setTarget(e.target); setPrice(e.price); setLoading(e.loading) }
  const setOther = (i: number, v: Partial<Solute>) => setOthers(others.map((o, j) => (j === i ? { ...o, ...v } : o)))
  const h2 = 'text-sm font-bold', two = 'grid grid-cols-2 items-end gap-3', th = 'pb-2 text-right font-semibold', td = 'py-2 text-right font-mono text-white'

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <div className="flex flex-col gap-5 self-start">
        <section className={`${card} flex flex-col gap-4`}>
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-300">Start from an example</div>
            <div className="flex flex-wrap gap-1.5">{EXAMPLES.map((e) => <button key={e.t} type="button" onClick={() => load(e)} className="h-8 rounded-md border border-[#1f2b45] px-2.5 text-xs font-semibold text-slate-300 hover:border-[#93D419] hover:text-white">{e.t}</button>)}</div>
          </div>
          <h2 className={`${h2} border-t border-[#1f2b45] pt-4`}>Leach slurry</h2>
          <div className={two}><Num label="Dry solids" unit="t/h" value={solids} onChange={setSolids} /><Num label="Solids" unit="% w/w" value={feedCw} onChange={setFeedCw} max={99} /></div>
          <div className={two}>
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">Metal<input value={sym} maxLength={10} onChange={(e) => setSym(e.target.value)} className={field} /></label>
            <Num label="In the liquor" unit="g/L" value={metal} onChange={setMetal} />
          </div>
          <Num label="Liquor SG" value={sg} onChange={setSg} />
          <h2 className={`${h2} border-t border-[#1f2b45] pt-4`}>Thickeners and wash</h2>
          <div className={two}><Num label={`Thickeners, 1 to ${MAX_STAGES}`} value={n} onChange={setN} min={1} max={MAX_STAGES} /><Num label="Mixing efficiency" unit="%" value={mix} onChange={setMix} max={100} /></div>
          <div className={two}><Num label="Underflow solids" unit="% w/w" value={ufCw} onChange={setUfCw} max={99} /><Num label="Last one, 0 = same" unit="% w/w" value={ufLast} onChange={setUfLast} max={99} /></div>
          <Num label="Wash ratio" unit="m³/m³ last UF liquor" value={wr} onChange={setWr} />
          <div className={two}><Num label={`${name} in the wash`} unit="g/L" value={washC} onChange={setWashC} /><Num label="Target recovery" unit="%" value={target} onChange={setTarget} max={99.99} /></div>
        </section>
        <section className={`${card} flex flex-col gap-3`}>
          <h2 className={h2}>Other dissolved species</h2>
          {others.length > 0 && <div className="grid grid-cols-[1fr_72px_72px_20px] gap-2 text-[11px] font-semibold text-slate-400"><span>Name</span><span className="text-right">Liquor</span><span className="text-right">Wash, g/L</span><span /></div>}
          {others.map((o, i) => (
            <div key={i} className="grid grid-cols-[1fr_72px_72px_20px] items-center gap-2">
              <input aria-label={`Species ${i + 1}`} value={o.name} maxLength={12} placeholder="H2SO4" onChange={(e) => setOther(i, { name: e.target.value })} className={field} />
              {(['gl', 'wash'] as const).map((k) => <Cell key={k} label={`${o.name || 'Species'} in the ${k === 'gl' ? 'leach liquor' : 'wash'}, g/L`} value={o[k]} onChange={(v) => setOther(i, { [k]: v })} />)}
              <button type="button" aria-label={`Remove ${o.name || 'species'}`} onClick={() => setOthers(others.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-300">×</button>
            </div>
          ))}
          {others.length < 6 && <button type="button" onClick={() => setOthers([...others, { name: '', gl: 1, wash: 0 }])} className="h-9 rounded-md border border-dashed border-[#1f2b45] text-sm font-semibold text-[#38bdf8] hover:bg-white/5">+ Add species</button>}
        </section>
        <section className={`${card} flex flex-col gap-4`}>
          <h2 className={h2}>Size and cost</h2>
          <div className={two}><Num label="Solids loading" unit="t/h·m²" value={loading} onChange={setLoading} /><Num label="Max rise rate" unit="m/h" value={rise} onChange={setRise} /></div>
          <div className={two}><Num label="Availability" unit="%" value={avail} onChange={setAvail} max={100} /><Num label={`${name} price`} unit="$/t" value={price} onChange={setPrice} /></div>
          <Num label="Yearly cost of one thickener" unit="k$/y" value={perCcd} onChange={setPerCcd} />
          <Note>Capital charge, power, flocculant and upkeep together. All values are examples, prices included; replace them with your own.</Note>
        </section>
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        {!r.ok ? (
          <section role="alert" className={`${card} text-sm text-amber-300`}>{r.error}</section>
        ) : (
          <>
            <section className={card}>
              <h2 className={`${h2} mb-3`}>CCD circuit, {stages} {stages === 1 ? 'thickener' : 'thickeners'}</h2>
              <div className="overflow-x-auto"><CcdCircuit r={r} sym={name} num={(v, d = 2) => fmt(v, d)} solids={solids} feedGL={metal} washGL={washC} diameters={size.map((s) => s.diameter)} /></div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Big label={`Wash recovery, target ${fmt(target, 2)}%`} value={fmt(r.recovery, 2)} unit="%" accent={reached} />
                <Big label={`${name} lost with the residue`} value={fmtS(lossTy, 1)} unit="t/y" />
                <Big label="Value lost" value={fmtS((lossTy * price) / 1e6, 2)} unit="M$/y" />
                <Big label="PLS" value={fmt(r.plsGL, 2)} unit={`g/L at ${fmt(r.plsFlow, 0)} m³/h`} />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                {([['Wash', `${fmt(r.wash, 0)} m³/h`], ['PLS dilution', `${fmt(r.plsFlow / r.feedLiquor, 2)} ×`], ['Largest thickener', `${fmt(big.diameter, 1)} m, set by the ${big.by}`], [`${name} balance, out / in`, `${fmt((r.outKgH / r.inKgH) * 100, 2)}%`]] as const).map(([a, b]) => <div key={a}><dt className="text-slate-400">{a}</dt><dd className="mt-0.5 font-mono text-sm text-white">{b}</dd></div>)}
              </dl>
              {notes.length > 0 && <ul className="mt-4 space-y-1.5 text-xs leading-relaxed text-amber-200">{notes.map((t) => <li key={t}>⚠ {t}</li>)}</ul>}
            </section>

            <div className="grid gap-5 xl:grid-cols-2">
              <section className={card}>
                <h2 className={h2}>Reach {fmt(target, 2)}% recovery</h2>
                <p className="mb-3 mt-1 text-xs text-slate-400">Add thickeners or add wash. The dot is your case.</p>
                <LossChart p={input} n={stages} target={target} />
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <button type="button" disabled={!need || need === stages} onClick={() => need && setN(need)} className="rounded-lg border border-[#1f2b45] px-3 py-2 text-left text-xs text-slate-300 enabled:hover:border-[#93D419]">At wash ratio {fmt(wr, 2)}<b className="block font-mono text-base text-white">{need ? `${need} ${need === 1 ? 'thickener' : 'thickeners'}` : `more than ${MAX_STAGES}`}</b>{need && need !== stages ? <span className="font-semibold text-[#93D419]">Use</span> : null}</button>
                  <button type="button" disabled={wash === null} onClick={() => wash !== null && setWr(Math.ceil(wash * 100) / 100)} className="rounded-lg border border-[#1f2b45] px-3 py-2 text-left text-xs text-slate-300 enabled:hover:border-[#93D419]">With {stages} {stages === 1 ? 'thickener' : 'thickeners'}<b className="block font-mono text-base text-white">{wash === null ? 'ratio above 10' : `wash ratio ${fmt(Math.ceil(wash * 100) / 100, 2)}`}</b>{wash !== null ? <span className="font-semibold text-[#93D419]">Use</span> : null}</button>
                </div>
              </section>
              <section className={card}>
                <h2 className={h2}>How many thickeners pay?</h2>
                <p className="mb-3 mt-1 text-xs text-slate-400">Lost {name} plus thickener cost, per year. Lowest total: <b className="text-white">{cost.best}</b>. Select a row to use it.</p>
                <div className="flex flex-col">
                  <div className="grid grid-cols-[34px_58px_1fr_74px] gap-3 px-1 pb-1 text-[11px] font-semibold text-slate-400"><span /><span className="text-right">Loss</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#38bdf8]" />{name} lost <i className="ml-2 mr-1 inline-block h-2 w-2 rounded-sm bg-slate-500" />Thickeners</span><span className="text-right">M$/y</span></div>
                  {cost.rows.map((c) => {
                    const on = c.n === stages, best = c.n === cost.best
                    return (
                      <button key={c.n} type="button" disabled={!c.ok} aria-pressed={on} aria-label={`${c.n} thickeners${best ? ', lowest total' : ''}`} onClick={() => setN(c.n)} className={`grid h-8 grid-cols-[34px_58px_1fr_74px] items-center gap-3 rounded-md px-1 text-left enabled:hover:bg-white/5 ${on ? 'bg-[#93D419]/15' : ''}`}>
                        <span className={`text-right font-mono text-xs ${on ? 'font-bold text-white' : 'text-slate-400'}`}>{best ? '★ ' : ''}{c.n}</span>
                        <span className="text-right font-mono text-xs text-slate-300">{c.ok ? `${fmtS(c.lossPct, 1)}%` : '–'}</span>
                        <span className="flex h-3">{c.ok && <><span className="h-full bg-[#38bdf8]" style={{ width: `${(c.valueLost / maxTotal) * 100}%` }} /><span className="h-full rounded-r bg-slate-500" style={{ width: `${(c.cost / maxTotal) * 100}%` }} /></>}</span>
                        <span className={`text-right font-mono text-xs ${on || best ? 'font-bold text-white' : 'text-slate-300'}`}>{c.ok ? fmtS(c.total / 1e6, 2) : '–'}</span>
                      </button>
                    )
                  })}
                </div>
              </section>
            </div>

            <section className={`${card} overflow-x-auto`}>
              <h2 className={`${h2} mb-3`}>Each thickener</h2>
              <table className="w-full min-w-[640px] text-sm">
                <thead><tr className="text-xs text-slate-400"><th className="pb-2 text-left font-semibold">Thickener</th>{['Overflow, m³/h', `Overflow, g/L ${name}`, 'Underflow liquor, m³/h', `Underflow, g/L ${name}`, 'Rise rate, m/h', 'Diameter, m'].map((t) => <th key={t} className={th}>{t}</th>)}</tr></thead>
                <tbody>{r.stages.map((s, i) => <tr key={s.stage} className="border-t border-[#1f2b45]"><td className="py-2 text-slate-300">{s.stage}{s.stage === 1 ? ' (PLS)' : s.stage === stages ? ' (wash in)' : ''}</td>{[fmt(s.overflowM3h, 0), fmt(s.overflowGL, 3), fmt(s.underflowM3h, 0), fmt(s.underflowGL, 3), fmt(size[i].rise, 2), fmt(size[i].diameter, 1)].map((v, k) => <td key={k} className={td}>{v}</td>)}</tr>)}</tbody>
              </table>
            </section>

            <section className={`${card} overflow-x-auto`}>
              <h2 className={h2}>What leaves with the residue</h2>
              <p className="mb-3 mt-1 text-xs text-slate-400">Dissolved species in the liquor of the last underflow. Free acid here must be neutralised in the tailings.</p>
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="text-xs text-slate-400"><th className="pb-2 text-left font-semibold">Species</th>{['Leach liquor, g/L', 'PLS, g/L', 'Residue liquor, g/L', 'kg/h', 'kg per t solids', 'To the PLS'].map((t) => <th key={t} className={th}>{t}</th>)}</tr></thead>
                <tbody>{table.map((o, i) => <tr key={i} className="border-t border-[#1f2b45]"><td className="py-2 text-slate-300">{o.name}</td>{[fmt(o.gl, 2), fmt(o.r.plsGL, 2), fmtS(o.r.stages[stages - 1].underflowGL, 3), fmtS(o.r.lossKgH, 1), fmtS(o.r.lossKgH / solids, 3), `${fmt(o.r.recovery, 1)}%`].map((v, k) => <td key={k} className={td}>{v}</td>)}</tr>)}</tbody>
              </table>
            </section>
          </>
        )}
        <Note>Steady-state balance on every thickener. Wash ratio is the wash volume over the liquor volume in the last underflow. Mixing efficiency is the share of underflow liquor that meets the wash; the rest passes on unwashed. The model takes one liquor SG, clear overflow, and no leaching, precipitation or adsorption in the thickeners. Diameters are for a first estimate; size thickeners from settling tests.</Note>
      </div>
    </div>
  )
}
