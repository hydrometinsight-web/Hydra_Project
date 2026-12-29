'use client'

import { useDeferredValue, useMemo } from 'react'
import { useSaved } from '../../calc/store'
import { ACID_M, ALKALI, SULFIDES, metalOf, type PhInput } from '@/lib/hydrocore/aqueous'
import { doseCurve, phCurve, reach, sulfurFor, treat, window_, type Goal } from '@/lib/hydrocore/precip'
import { Big, Note, Num, Pick, card, fmt, fmtS } from './Tools'
import { Limits, LineChart, LIQUORS, LiquorPanel, PhSlider, conc, inText, useLiquor } from './Liquor'

const START = LIQUORS[1]
/** Which metal leaves the liquor at which pH, as hydroxide or sulfide. */
export default function PrecipTool() {
  const q = useLiquor({ acid: START.acid, metals: START.metals.map(([id, gl]) => ({ id, gl })) })
  const [goals, setGoals] = useSaved<Record<string, string>>('goals', START.goals as Record<string, string>), g = goals as Record<string, Goal>
  const [how, setHow] = useSaved('how', 'hydroxide'), [pHh, setPHh] = useSaved('pH', 5.9), [pHs, setPHs] = useSaved('pHs', 1.5), [dose, setDose] = useSaved('dose', 1.1), [sulf, setSulf] = useSaved('sulfide', 'NaHS')
  const [out, setOut] = useSaved('out', 99), [loss, setLoss] = useSaved('loss', 1), [flow, setFlow] = useSaved('flow', 10), [reagent, setReagent] = useSaved('reagent', 'NaOH'), [purity, setPurity] = useSaved('purity', 98), [util, setUtil] = useSaved('util', 95), [aged, setAged] = useSaved('aged', false)
  const S = how === 'sulfide', pH = S ? pHs : pHh, setPH = S ? setPHs : setPHh
  const base: PhInput = useMemo(() => ({ ...q.feed, alkali: reagent, sulfide: sulf, aged }), [q.feed, reagent, sulf, aged]), dp = useDeferredValue(base)
  const full = sulfurFor(dp, g), sGL = S ? full * dose : 0
  const r = useMemo(() => treat({ ...dp, sGL }, { flow, pH, purity, util }), [dp, sGL, flow, pH, purity, util])
  const c = useMemo(() => phCurve(dp), [dp]), d = useMemo(() => (S && full > 0 ? doseCurve(dp, pH, full) : null), [S, dp, pH, full])
  const w = useMemo(() => window_(c, g, out, loss), [c, g, out, loss]), nm = (id?: string) => (id ? inText(metalOf(id)!.name) : '')
  const shown = r.metals.filter((m) => m.inGL > 0), lines = (y: Record<string, number[]>) => shown.filter((m) => y[m.id]).map((m) => ({ id: m.id, label: metalOf(m.id)!.label, color: metalOf(m.id)!.color, y: y[m.id] }))
  const lost = shown.filter((m) => g[m.id] === 'keep' && m.pct > loss), stay = shown.filter((m) => g[m.id] === 'remove' && m.pct < out && (!S || metalOf(m.id)!.sulfide)), fe3 = S ? (shown.find((m) => m.id === 'Fe3')?.inGL ?? 0) / 55.845 / 2 : 0, su = SULFIDES.find((x) => x.id === sulf)!, al = ALKALI.find((a) => a.id === reagent) ?? ALKALI[0]
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <section className={`${card} flex flex-col gap-4 self-start`}>
        <LiquorPanel q={q} goals={g} onGoal={(id, v) => { const { [id]: _, ...rest } = goals; setGoals(v ? { ...rest, [id]: v } : rest) }} onLoad={(e) => { setGoals((e.goals ?? {}) as Record<string, string>); const k = window_(phCurve({ ...base, medium: e.medium, acidGL: e.acid, naGL: 0, tempC: 25, metals: e.metals.map(([id, gl]) => ({ id, gl })) }), e.goals ?? {}, out, loss); if (k) setPHh(k.best) }}>
          <Num label="Flow" unit="m³/h" value={flow} onChange={(v) => v > 0 && setFlow(v)} />
        </LiquorPanel>
        <h2 className="border-t border-[#1f2b45] pt-4 text-sm font-bold">Target</h2>
        <div className="grid grid-cols-2 gap-3"><Num label="Remove at least" unit="%" value={out} onChange={setOut} max={99.99} /><Num label="Lose at most" unit="%" value={loss} onChange={setLoss} max={50} /></div>
        <h2 className="border-t border-[#1f2b45] pt-4 text-sm font-bold">Reagents</h2>
        {S && <Pick label="Sulfide" value={sulf} onChange={setSulf} options={SULFIDES.map((x) => [x.id, x.name])} />}
        <Pick label={S ? 'Alkali to hold the pH' : 'Alkali'} value={al.id} onChange={setReagent} options={ALKALI.map((a) => [a.id, a.name])} />
        <div className="grid grid-cols-2 gap-3"><Num label="Purity" unit="%" value={purity} onChange={(v) => v > 0 && setPurity(v)} max={100} /><Num label="Utilisation" unit="%" value={util} onChange={(v) => v > 0 && setUtil(v)} max={100} /></div>
        <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-slate-300"><input type="checkbox" checked={aged} onChange={(e) => setAged(e.target.checked)} className="mt-0.5 accent-[#93D419]" />Aged solids, such as goethite and gibbsite. They hold less metal in solution, but take hot, slow precipitation.</label>
        <Note>Example values; replace them with your own.</Note>
      </section>
      <div className="flex min-w-0 flex-col gap-5">
        <section className={card}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold">{S ? 'Precipitate as sulfides' : 'Precipitate as hydroxides'}</h2>
            <div role="group" aria-label="Precipitate with" className="flex gap-1 rounded-lg border border-[#1f2b45] p-0.5 text-xs font-semibold">{([['hydroxide', 'Alkali'], ['sulfide', 'Sulfide']] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={how === k} onClick={() => setHow(k)} className={`h-8 rounded-md px-3 ${how === k ? 'bg-[#1a2744] text-white' : 'text-slate-400 hover:text-white'}`}>{t}</button>)}</div>
          </div>
          {!shown.length ? <p className="text-sm text-slate-400">Add the metals of your liquor on the left.</p> : S ? (
            d ? <>
              <p className="mb-2 text-xs text-slate-400">Sulfide against the need of the metals to remove, at pH {pH.toFixed(1)}. 1 is the exact need. Click to set the dose.</p>
              <LineChart name="dose" x={d.x} lines={lines(d.out)} at={Math.min(2, dose)} onAt={setDose} xLabel="Dose, × the exact need" yLabel="% out of solution" xStep={0.25} digits={2} />
              <div className="mt-2 grid items-end gap-4 md:grid-cols-[1fr_150px]"><PhSlider value={pH} onChange={setPH} max={8} label="Hold the pH at" /><Num label="Dose" unit="× need" value={dose} onChange={setDose} max={2} /></div>
            </> : <p className="text-sm text-slate-400">Mark at least one metal that forms a sulfide (Cu, Zn, Cd, Pb, Ni, Co, Fe²⁺ or Mn) as <b className="text-slate-200">Remove</b>.</p>
          ) : <>
            {w && (
              <div className={`mb-3 flex flex-wrap items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] leading-relaxed ${w.ok ? 'bg-[#93D419]/10 text-slate-200' : 'bg-amber-400/10 text-amber-200'}`}>
                <p className="min-w-[260px] flex-1">{w.ok ? <>Hold <b className="text-white">pH {w.from.toFixed(1)}{w.first ? ` to ${w.to.toFixed(1)}` : ' or higher'}</b>. Below it {nm(w.late)} stays in solution{w.first ? `; above it you lose ${nm(w.first)}` : ''}.{w.to - w.from < 0.4 && ' That is narrow: control the pH closely, or use two steps.'}</> : w.from === Infinity ? <>{metalOf(w.late!)!.name} does not reach {out}% removal at any pH. Try sulfide, or lower the target.</> : <>No pH does both: {nm(w.late)} needs pH {w.from.toFixed(1)}, but {nm(w.first)} starts to go at pH {w.to.toFixed(1)}. Use two steps, sulfide, or another separation.</>}</p>
                {Math.abs(pH - w.best) > 0.049 && <button type="button" onClick={() => setPHh(w.best)} className="h-8 rounded-md bg-[#93D419] px-3 text-xs font-bold text-[#0b1220] hover:brightness-110">Use pH {w.best.toFixed(1)}</button>}
              </div>
            )}
            <LineChart name="ph" x={c.pH} lines={lines(c.out)} at={pH} onAt={setPH} xLabel="pH" yLabel="% out of solution" xStep={1} band={w} markX={{ x: c.feedPH, label: 'feed' }} />
            <PhSlider value={pH} onChange={setPH} label="Hold the pH at" />
          </>}
        </section>
        {shown.length > 0 && <>
          <section className={`${card} overflow-x-auto`}>
            <h2 className="mb-3 text-sm font-bold">Metals at pH {pH.toFixed(1)}</h2>
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="text-xs text-slate-400">{['Metal', 'In', 'Left in solution', 'Out', 'Solid', ...(S ? [] : ['1% out at', `${out}% out at`])].map((h, i) => <th key={h} className={`pb-2 font-semibold ${i && h !== 'Solid' ? 'text-right' : 'pl-3 text-left first:pl-0'}`}>{h}</th>)}</tr></thead>
              <tbody>{shown.map((m) => {
                const e = metalOf(m.id)!, bad = lost.includes(m) || stay.includes(m), at = (v?: number) => (v === undefined ? '–' : v <= 0.5 ? '< 0.5' : `pH ${v.toFixed(1)}`), td = 'py-2 text-right font-mono text-slate-200'
                return <tr key={m.id} className="border-t border-[#1f2b45]"><td className="py-2 text-white"><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: e.color }} />{e.name}{g[m.id] && <span className={`ml-2 text-xs ${g[m.id] === 'keep' ? 'text-[#93D419]' : 'text-amber-200'}`}>{g[m.id]}</span>}</td><td className={td}>{conc(m.inGL)}</td><td className={td}>{conc(m.outGL)}</td><td className={`py-2 text-right font-mono font-bold ${bad ? 'text-amber-200' : 'text-white'}`}>{bad ? '⚠ ' : ''}{m.pct > 99.95 ? '> 99.9' : fmt(m.pct, 1)}%</td><td className="py-2 pl-3 text-slate-300">{m.solid || '–'}</td>{!S && <><td className={td}>{at(reach(c, m.id, 1))}</td><td className={td}>{at(reach(c, m.id, out))}</td></>}</tr>
              })}</tbody>
            </table>
          </section>
          <section className={card}>
            <h2 className="mb-3 text-sm font-bold">Reagents and solids</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {S && <Big label={SULFIDES.find((x) => x.id === sulf)!.name.split(', ')[1]} value={fmtS(r.sulfideKgH, 1)} unit="kg/h, 100%" accent />}
              {r.needsAcid > 0 ? <Big label={`${ACID_M[q.med].name} to come down to this pH`} value={fmtS(r.needsAcid, 1)} unit="kg/h" accent={!S} /> : <Big label={`${al.name.split(',')[0]} as delivered`} value={fmtS(r.fedKgH, 1)} unit="kg/h" accent={!S} />}
              <Big label="Dry solids" value={fmtS(r.solidsKgH, 1)} unit="kg/h" />
              <Big label="of which gypsum" value={r.gypsum > 0 ? fmtS(r.gypsum, 1) : '–'} unit={r.gypsum > 0 ? 'kg/h' : ''} />
              {!S && <Big label="Metal in the solids" value={fmtS(shown.reduce((a, m) => a + m.kgH, 0), 1)} unit="kg/h" />}
              {S && <Big label="H₂S over the liquor" value={r.h2sBar < 1e-6 ? '< 1' : r.h2sBar >= 0.01 ? fmtS(r.h2sBar, 2) : fmt(r.h2sBar * 1e6, 0)} unit={r.h2sBar >= 0.01 ? 'bar' : 'ppm'} />}
            </div>
            <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-amber-200 empty:hidden">
              {S && r.h2sBar > 1e-6 && <li>⚠ Hydrogen sulfide is very toxic: 100 ppm is immediately dangerous to life. This liquor can release {r.h2sBar >= 0.01 ? 'far more' : `up to ${fmt(r.h2sBar * 1e6, 0)} ppm`} in a closed gas space. Close the tank, scrub its gas and monitor the area.</li>}
              {fe3 > 0 && <li>⚠ Iron(III) uses up sulfide first and makes sulfur: about {fmtS(fe3 * su.M * flow, 1)} kg/h more {su.id}, which is not in the figures above. Reduce the iron or remove it before this step.</li>}
              {!S && pH > al.top && <li>⚠ {al.name.split(',')[0]} does not take a liquor above about pH {al.top} in practice{al.co2 ? ', and metal carbonates are not in this calculation' : ''}. Choose a stronger alkali.</li>}
              {lost.length > 0 && <li>⚠ More than {loss}% of {lost.map((m) => nm(m.id)).join(', ')} goes with the solids: {lost.map((m) => `${fmtS(m.kgH, 1)} kg/h ${metalOf(m.id)!.el}`).join(', ')}.</li>}
            </ul>
          </section>
        </>}
        <Note><Limits /> {S ? 'Sulfides start as fine, fresh solids; the constants are for those. Metals that stay in solution at equilibrium can still go down with a local excess of reagent.' : 'Mn²⁺ and Fe²⁺ are taken as not oxidised: with air or an oxidant they leave at a much lower pH. Basic salts and carbonates are not included.'}</Note>
      </div>
    </div>
  )
}
