'use client'

import { useDeferredValue, useMemo } from 'react'
import { useSaved } from '../../calc/store'
import { ACID_M, ALKALI, metalOf, type PhInput } from '@/lib/hydrocore/aqueous'
import { phCurve, treat } from '@/lib/hydrocore/precip'
import { Big, Note, Num, Pick, card, fmt, fmtS } from './Tools'
import { Limits, LineChart, LiquorPanel, PhSlider, conc, useLiquor } from './Liquor'

/** Alkali, gypsum, CO2 and solids to bring a liquor to a pH. */
export default function NeutTool() {
  const q = useLiquor({ acid: 10, metals: [] })
  const [flow, setFlow] = useSaved('flow', 100), [reagent, setReagent] = useSaved('reagent', 'CaCO3'), [purity, setPurity] = useSaved('purity', 95), [util, setUtil] = useSaved('util', 90)
  const [pH, setPH] = useSaved('pH', 5), [strength, setStrength] = useSaved('strength', 20), [hours, setHours] = useSaved('hours', 24), [price, setPrice] = useSaved('price', 0)
  const al = ALKALI.find((a) => a.id === reagent) ?? ALKALI[0]
  const p: PhInput = useMemo(() => ({ ...q.feed, alkali: al.id, strength }), [q.feed, al.id, strength]), dp = useDeferredValue(p)
  const c = useMemo(() => phCurve(dp), [dp]), r = useMemo(() => treat(dp, { flow, pH, purity, util }), [dp, flow, pH, purity, util])
  const all = useMemo(() => ALKALI.map((a) => ({ a, r: treat({ ...dp, alkali: a.id }, { flow, pH, purity, util }) })), [dp, flow, pH, purity, util])
  // Dose on the x axis: pH as a function of kg per m3 of feed
  const perM3 = al.M / al.eq / (purity / 100) / (util / 100), from = Math.max(0, c.eq.findIndex((v) => v > 0)), last = c.pH.findIndex((v) => v > Math.min(12, al.top + 0.05))
  const pts = c.pH.map((y, i) => [c.eq[i] * perM3, y]).slice(from, last < 0 ? undefined : last), top = Math.max(1e-6, (pts.length ? pts[pts.length - 1][0] : 1) * 1.04), n = 160
  const x = Array.from({ length: n + 1 }, (_, i) => (top * i) / n), y = x.map((v) => { const i = pts.findIndex((s) => s[0] >= v); if (i <= 0) return i === 0 ? (v <= 0 ? c.feedPH : c.feedPH + (pts[0][1] - c.feedPH) * (v / Math.max(1e-12, pts[0][0]))) : pts[pts.length - 1]?.[1] ?? 0; const [a, b] = [pts[i - 1], pts[i]]; return a[1] + ((v - a[0]) / Math.max(1e-12, b[0] - a[0])) * (b[1] - a[1]) })
  const dose = r.fedKgH / flow, step = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((s) => top / s <= 8) ?? top / 5
  const parts = [{ k: 'acid', t: `Free ${ACID_M[q.med].name}`, eq: r.split.acid }, ...r.split.metals.map((m) => ({ k: m.id, t: `${metalOf(m.id)!.name} hydroxide`, eq: m.eq })), ...(r.split.rest > 0.005 * r.split.total ? [{ k: 'rest', t: 'Ions in solution', eq: r.split.rest }] : [])], most = Math.max(1e-12, ...parts.map((s) => s.eq))
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <section className={`${card} flex flex-col gap-4 self-start`}>
        <LiquorPanel q={q} />
        <Num label="Flow" unit="m³/h" value={flow} onChange={(v) => v > 0 && setFlow(v)} />
        <h2 className="border-t border-[#1f2b45] pt-4 text-sm font-bold">Alkali</h2>
        <Pick label="Reagent" value={al.id} onChange={setReagent} options={ALKALI.map((a) => [a.id, a.name])} />
        <div className="grid grid-cols-2 gap-3"><Num label="Purity" unit="%" value={purity} onChange={(v) => v > 0 && setPurity(v)} max={100} /><Num label="Utilisation" unit="%" value={util} onChange={(v) => v > 0 && setUtil(v)} max={100} /></div>
        <Num label="Strength of the slurry or solution" unit="% w/w" value={strength} onChange={(v) => v >= 1 && setStrength(v)} max={100} />
        <div className="grid grid-cols-2 gap-3"><Num label="Running time" unit="h/day" value={hours} onChange={setHours} max={24} /><Num label="Price" unit="per t" value={price} onChange={setPrice} /></div>
        <Note>Example values; replace them with your own. Set the strength to 100 for a dry reagent.</Note>
      </section>
      <div className="flex min-w-0 flex-col gap-5">
        <section className={card}>
          <h2 className="mb-3 text-sm font-bold">From pH {r.feedPH.toFixed(1)} to {pH.toFixed(1)}</h2>
          <PhSlider value={pH} onChange={setPH} label="Take the liquor to" />
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Big label={`${al.name.split(',')[0]} as delivered`} value={fmtS(r.fedKgH, 0)} unit="kg/h" accent />
            <Big label="Per day" value={fmtS((r.fedKgH * hours) / 1000, 1)} unit="t/d" />
            <Big label="Per m³ of liquor" value={fmtS(dose, 2)} unit="kg/m³" />
            {price > 0 ? <Big label="Reagent cost" value={fmt(((r.fedKgH * hours) / 1000) * price, 0)} unit="per day" /> : <Big label="Liquor out" value={fmt(r.outM3h, 1)} unit="m³/h" />}
            <Big label="Dry solids" value={fmtS(r.solidsKgH, 0)} unit="kg/h" />
            <Big label="of which gypsum" value={r.gypsum > 0 ? fmtS(r.gypsum, 0) : '–'} unit={r.gypsum > 0 ? 'kg/h' : ''} />
            <Big label="CO₂ released" value={r.co2KgH > 0 ? fmtS(r.co2KgH, 0) : '–'} unit={r.co2KgH > 0 ? 'kg/h' : ''} />
            <Big label="Water with the reagent" value={fmtS(r.waterM3h, 1)} unit="m³/h" />
          </div>
          <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-amber-200 empty:hidden">
            {r.needsAcid > 0.01 * flow * 0.05 && pH < r.feedPH - 0.05 && <li>⚠ The liquor is already above this pH. To come down it needs {fmtS(r.needsAcid, 0)} kg/h {ACID_M[q.med].name} instead.</li>}
            {pH > al.top && <li>⚠ {al.name.split(',')[0]} does not take a liquor above about pH {al.top} in practice{al.co2 ? '; carbonates and dissolved CO₂ are not in this calculation' : ''}. Use a stronger alkali for the last step.</li>}
            {r.point.tot.Ca > 0 && q.med === 'sulfate' && r.gypsum > 0 && <li>⚠ The liquor leaves saturated with gypsum, {conc(r.point.rows.find((k) => k.id === 'Ca')!.aq * 40.078)} Ca. It can scale pipes, filters and SX.</li>}
          </ul>
        </section>
        <section className={card}>
          <h2 className="mb-1 text-sm font-bold">Titration curve</h2>
          <p className="mb-2 text-xs text-slate-400">A flat part is a metal that precipitates and takes up the alkali. {al.top < 12 ? `Shown up to pH ${al.top}, about what this reagent reaches.` : ''}</p>
          <LineChart name="titration" x={x} lines={[{ id: 'pH', label: 'pH', color: '#38bdf8', y, pts: [[0, c.feedPH], ...pts] }]} dotY={pH} at={Math.min(top, dose)} xLabel={`${al.name.split(',')[0]} as delivered, kg per m³ of liquor`} yLabel="pH" yMax={al.top > 9 ? 12 : 8} yUnit="" xStep={step} digits={top < 5 ? 2 : 1} />
        </section>
        <div className="grid gap-5 xl:grid-cols-2">
          <section className={card}>
            <h2 className="mb-3 text-sm font-bold">Where the alkali goes</h2>
            {r.split.total > 1e-9 ? parts.map((s, i) => (
              <div key={s.k} className="grid h-8 grid-cols-[150px_1fr_44px] items-center gap-3 text-xs"><span className="text-slate-300">{s.t}</span><span className="h-3"><span className={`block h-full min-w-[2px] rounded-r ${i === 0 ? 'bg-[#93D419]' : 'bg-slate-500'}`} style={{ width: `${(s.eq / most) * 100}%` }} /></span><span className="text-right font-mono text-white">{fmt((s.eq / r.split.total) * 100, 0)}%</span></div>
            )) : <p className="text-sm text-slate-400">No alkali is needed at this pH.</p>}
          </section>
          <section className={`${card} overflow-x-auto`}>
            <h2 className="mb-1 text-sm font-bold">Compare reagents</h2>
            <p className="mb-2 text-xs text-slate-400">Same purity, utilisation and strength. Select a row to use it.</p>
            <table className="w-full min-w-[380px] text-sm">
              <thead><tr className="text-xs text-slate-400">{['Reagent', 'kg/h', 'Dry solids, kg/h', 'CO₂, kg/h'].map((h, i) => <th key={h} className={`pb-2 font-semibold ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
              <tbody>{all.map(({ a, r: k }) => { const on = a.id === al.id, td = `py-1.5 text-right font-mono ${on ? 'font-bold text-white' : 'text-slate-300'}`; return <tr key={a.id} className={`border-t border-[#1f2b45] ${on ? 'bg-white/5' : ''}`}><td className="py-1.5"><button type="button" aria-pressed={on} onClick={() => setReagent(a.id)} className={`text-left font-semibold ${on ? 'text-[#93D419]' : 'text-slate-200 hover:text-white hover:underline'}`}>{a.name.split(', ')[0]}</button></td>{pH > a.top ? <td colSpan={3} className="py-1.5 text-right text-xs text-slate-400">stops near pH {a.top}</td> : <><td className={td}>{fmtS(k.fedKgH, 0)}</td><td className={td}>{fmtS(k.solidsKgH, 0)}</td><td className={td}>{k.co2KgH > 0 ? fmtS(k.co2KgH, 0) : '–'}</td></>}</tr> })}</tbody>
            </table>
          </section>
        </div>
        <Note>Dry solids are gypsum, hydroxides, and the reagent that did not react or is not pure. CO₂ is taken to leave the tank. <Limits /></Note>
      </div>
    </div>
  )
}
