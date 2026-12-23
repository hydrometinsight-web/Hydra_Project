'use client'

import { useSaved } from '../../calc/store'
import { ccd, stagesFor, washFor, MAX_STAGES } from '@/lib/hydrocore/ccd'
import { Num, Big, Note, card, fmt } from './Tools'

export default function CcdTool() {
  const [solids, setSolids] = useSaved('solids', 100)
  const [feedCw, setFeedCw] = useSaved('feedCw', 35)
  const [ufCw, setUfCw] = useSaved('ufCw', 50)
  const [sg, setSg] = useSaved('sg', 1.05)
  const [metal, setMetal] = useSaved('metal', 5)
  const [washC, setWashC] = useSaved('washC', 0)
  const [n, setN] = useSaved('n', 5)
  const [wr, setWr] = useSaved('wr', 2)
  const [mix, setMix] = useSaved('mix', 95)
  const [target, setTarget] = useSaved('target', 99)
  const [avail, setAvail] = useSaved('avail', 92)
  const [price, setPrice] = useSaved('price', 9000)

  const stages = Math.min(MAX_STAGES, Math.max(1, Math.round(n)))
  const input = { solidsTh: solids, feedSolids: feedCw, ufSolids: ufCw, liquorSg: sg, feedGL: metal, washGL: washC, washRatio: wr, mixing: mix }
  const r = ccd(input, stages)
  const curve = Array.from({ length: MAX_STAGES }, (_, i) => ccd(input, i + 1))
  const need = stagesFor(input, target)
  const wash = washFor(input, stages, target)
  const lossTy = (r.lossKgH * 8760 * (avail / 100)) / 1000
  const maxLoss = Math.max(...curve.map((c) => c.lossPct), 1e-9)

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <section className={`${card} flex flex-col gap-4 self-start`}>
        <h2 className="text-sm font-bold">Inputs</h2>
        <Num label="Dry solids" unit="t/h" value={solids} onChange={setSolids} />
        <Num label="Leach slurry solids" unit="% w/w" value={feedCw} onChange={setFeedCw} max={99} />
        <Num label="Underflow solids" unit="% w/w" value={ufCw} onChange={setUfCw} max={99} />
        <Num label="Liquor SG" value={sg} onChange={setSg} />
        <Num label="Metal in leach liquor" unit="g/L" value={metal} onChange={setMetal} />
        <Num label="Metal in wash" unit="g/L" value={washC} onChange={setWashC} />
        <Num label={`Thickeners in series, 1 to ${MAX_STAGES}`} value={n} onChange={setN} min={1} max={MAX_STAGES} />
        <Num label="Wash ratio" unit="m³/m³ UF liquor" value={wr} onChange={setWr} />
        <Num label="Mixing efficiency" unit="%" value={mix} onChange={setMix} max={100} />
        <Num label="Availability" unit="%" value={avail} onChange={setAvail} max={100} />
        <Num label="Metal price" unit="$/t" value={price} onChange={setPrice} />
        <Note>Example values, price included; replace them with your own.</Note>
      </section>
      <div className="flex min-w-0 flex-col gap-5">
        {!r.ok ? (
          <section role="alert" className={`${card} text-sm text-amber-300`}>{r.error}</section>
        ) : (
          <>
            <section className={card}>
              <h2 className="mb-3 text-sm font-bold">Result with {stages} {stages === 1 ? 'thickener' : 'thickeners'}</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <Big label="Wash recovery" value={fmt(r.recovery, 2)} unit="%" accent />
                <Big label="Soluble loss" value={fmt(r.lossPct, 2)} unit="%" />
                <Big label="Metal lost" value={fmt(lossTy, 0)} unit="t/y" />
                <Big label="Value lost" value={fmt((lossTy * price) / 1e6, 2)} unit="M$/y" />
                <Big label="PLS grade" value={fmt(r.plsGL, 2)} unit="g/L" />
                <Big label="PLS flow" value={fmt(r.plsFlow, 0)} unit="m³/h" />
                <Big label="Wash flow" value={fmt(r.wash, 0)} unit="m³/h" />
                <Big label="Underflow liquor" value={fmt(r.ufLiquor, 0)} unit="m³/h" />
                <Big label="PLS dilution" value={fmt(r.plsFlow / r.feedLiquor, 2)} unit="× leach liquor" />
              </div>
            </section>
            <section className={card}>
              <h2 className="mb-3 text-sm font-bold">Reach a target recovery</h2>
              <div className="grid items-end gap-3 sm:grid-cols-3">
                <Num label="Target wash recovery" unit="%" value={target} onChange={setTarget} max={99.99} />
                <Big label={`Thickeners at wash ratio ${fmt(wr, 2)}`} value={need ? String(need) : `> ${MAX_STAGES}`} />
                <Big label={`Wash ratio with ${stages} thickeners`} value={wash === null ? '> 10' : fmt(wash, 2)} />
              </div>
            </section>
            <section className={card}>
              <h2 className="text-sm font-bold">Soluble loss by number of thickeners</h2>
              <p className="mb-3 mt-1 text-xs text-slate-400">Same wash ratio. Select a row to use it.</p>
              <div className="flex flex-col">
                {curve.map((c, i) => {
                  const on = i + 1 === stages
                  return (
                    <button key={i} type="button" aria-pressed={on} onClick={() => setN(i + 1)} className="grid h-8 grid-cols-[28px_1fr_72px] items-center gap-3 rounded-md px-1 text-left hover:bg-white/5">
                      <span className={`text-right font-mono text-xs ${on ? 'font-bold text-white' : 'text-slate-400'}`}>{i + 1}</span>
                      <span className="h-3"><span className={`block h-full min-w-[2px] rounded-r ${on ? 'bg-[#93D419]' : 'bg-slate-500'}`} style={{ width: `${(c.lossPct / maxLoss) * 100}%` }} /></span>
                      <span className={`text-right font-mono text-xs ${on ? 'font-bold text-white' : 'text-slate-300'}`}>{fmt(c.lossPct, 2)} %</span>
                    </button>
                  )
                })}
              </div>
            </section>
            <section className={`${card} overflow-x-auto`}>
              <h2 className="mb-3 text-sm font-bold">Metal in each thickener</h2>
              <table className="w-full min-w-[420px] text-sm">
                <thead><tr className="text-xs text-slate-400"><th className="pb-2 text-left font-semibold">Thickener</th><th className="pb-2 text-right font-semibold">Overflow, g/L</th><th className="pb-2 text-right font-semibold">Underflow liquor, g/L</th><th className="pb-2 text-right font-semibold">Overflow, m³/h</th></tr></thead>
                <tbody>
                  {r.stages.map((s) => (
                    <tr key={s.stage} className="border-t border-[#1f2b45]">
                      <td className="py-2 text-slate-300">{s.stage}{s.stage === 1 ? ' (PLS)' : s.stage === stages ? ' (wash in)' : ''}</td>
                      <td className="py-2 text-right font-mono text-white">{fmt(s.overflowGL, 3)}</td>
                      <td className="py-2 text-right font-mono text-white">{fmt(s.underflowGL, 3)}</td>
                      <td className="py-2 text-right font-mono text-white">{fmt(s.overflowM3h, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}
        <Note>Steady-state balance on every thickener. Wash ratio is wash volume over underflow liquor volume. Mixing efficiency is the share of underflow liquor that meets the wash; the rest passes to the next stage unwashed. The model assumes one underflow density and one liquor SG, clear overflow, and no leaching, precipitation or adsorption in the thickeners.</Note>
      </div>
    </div>
  )
}
