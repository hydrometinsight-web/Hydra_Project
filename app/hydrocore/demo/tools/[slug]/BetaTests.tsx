'use client'

import { useEffect, useState } from 'react'
import { EXAMPLE_SHAKES, betaStats, emptyShake, parseShakes, type Shake } from '@/lib/hydrocore/ree'
import { openGuide } from '../../help/HowTo'
import { Big, Num, card, fmt } from './Tools'

/** A number cell that can be left empty. */
function Cell({ value, onChange, label }: { value: number | null; onChange: (v: number | null) => void; label: string }) {
  const [t, setT] = useState(value === null ? '' : String(value))
  useEffect(() => { const now = t.trim() === '' ? null : Number(t.replace(',', '.')); if (now !== value) setT(value === null ? '' : String(value)) }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input aria-label={label} inputMode="decimal" value={t}
      onChange={(e) => { setT(e.target.value); const s = e.target.value.trim(); if (s === '') return onChange(null); const v = Number(s.replace(',', '.')); if (isFinite(v) && v >= 0) onChange(v) }}
      className="h-8 w-full min-w-[56px] rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-right font-mono text-xs text-white focus:border-[#93D419] focus:outline-none" />
  )
}

type Props = { light: string; heavy: string; tests: Shake[]; onTests: (t: Shake[]) => void; err: number; onErr: (v: number) => void; stages: (beta: number) => number | null; onExample: () => void }

/** Shake-out tests for the pair at the cut, and the separation factor they give. */
export default function BetaTests({ light, heavy, tests, onTests, err, onErr, stages, onExample }: Props) {
  const [msg, setMsg] = useState('')
  const [sure, setSure] = useState(false)
  const s = betaStats(tests, light, heavy, err)
  const set = (i: number, p: Partial<Shake>) => onTests(tests.map((t, j) => (j === i ? { ...t, ...p } : t)))
  const paste = (text: string) => { const r = parseShakes(text); if (r.length) { onTests(r); setMsg(`${r.length} ${r.length === 1 ? 'test' : 'tests'} pasted.`) } else setMsg('Could not read these rows. Copy 6 or 8 columns in the order of the table.') }
  const add = () => { const l = tests[tests.length - 1]; onTests([...tests, emptyShake(l ? { oa: l.oa, lf: l.lf, hf: l.hf } : {})]) }
  // Entered data is only replaced after a second click
  const filled = JSON.stringify(tests) !== JSON.stringify(EXAMPLE_SHAKES) && s.all.some(({ t, r }) => r.ok || [t.lf, t.la, t.lo, t.hf, t.ha, t.ho].some((v) => v !== null))
  const loadExample = () => { if (filled && !sure) return setSure(true); setSure(false); onExample() }
  const a = s.n ? stages(s.lo) : null, b = s.n ? stages(s.hi) : null
  const closures = s.all.flatMap(({ t, r }, i) => (t.on && r.ok ? [r.closureL, r.closureH].flatMap((c) => (c !== null && (c < 95 || c > 105) ? [i + 1] : [])) : []))
  const weak = s.all.flatMap(({ t, r }, i) => (t.on && r.ok && r.rel > 0.15 ? [i + 1] : []))
  const th = 'pb-1.5 pl-2 text-right font-semibold'
  const cols: [keyof Shake, string][] = [['ph', 'equilibrium pH'], ['oa', 'O/A'], ['lf', `${light} in feed`], ['la', `${light} in aqueous`], ['lo', `${light} in organic`], ['hf', `${heavy} in feed`], ['ha', `${heavy} in aqueous`], ['ho', `${heavy} in organic`]]
  return (
    <section className={card} id="beta-tests">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 className="text-sm font-bold">Separation factor {heavy}/{light} from test data</h2>
        <button type="button" onClick={() => openGuide('lab')} className="ml-auto text-xs font-semibold text-[#93D419] hover:underline">How to run the test</button>
        <button type="button" onClick={loadExample} onBlur={() => setSure(false)} className={`text-xs font-semibold hover:underline ${sure ? 'text-amber-300' : 'text-[#93D419]'}`}>{sure ? 'Replace your tests? Click again' : 'Load Nd/Pr example'}</button>
      </div>
      <p className="mb-3 mt-1 max-w-3xl text-xs text-slate-400">One row per shake-out test. For each element enter the aqueous after contact, and either the feed or the organic. Use one unit throughout, for example g/L.</p>
      {tests.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-xs">
            <thead className="text-slate-400">
              <tr><th /><th /><th /><th colSpan={3} className="border-b border-[#1f2b45] pb-1 pl-2 text-center font-semibold text-slate-300">{light}</th><th colSpan={3} className="border-b border-[#1f2b45] pb-1 pl-2 text-center font-semibold text-slate-300">{heavy}</th><th colSpan={3} className="border-b border-[#1f2b45] pb-1 pl-2 text-center font-semibold text-slate-300">Result</th><th /></tr>
              <tr><th className="pb-1.5 text-left font-semibold">Use</th><th className={th}>pH</th><th className={th}>O/A</th>{[0, 1].map((k) => ['Feed', 'Aqueous', 'Organic'].map((h) => <th key={k + h} className={th}>{h}</th>))}<th className={th}>D {light}</th><th className={th}>D {heavy}</th><th className={th}>β</th><th /></tr>
            </thead>
            <tbody>{s.all.map(({ t, r }, i) => (
              <tr key={i} className={t.on ? '' : 'opacity-50'}>
                <td className="py-1"><label className="flex items-center gap-1.5 text-slate-400"><input type="checkbox" checked={t.on} onChange={(e) => set(i, { on: e.target.checked })} aria-label={`Use test ${i + 1}`} className="h-4 w-4 accent-[#93D419]" />{i + 1}</label></td>
                {cols.map(([k, l]) => <td key={k} className="py-1 pl-2"><Cell value={t[k] as number | null} onChange={(v) => set(i, { [k]: v })} label={`Test ${i + 1}, ${l}`} /></td>)}
                {r.ok ? <><td className="py-1 pl-2 text-right font-mono text-slate-200">{fmt(r.dL, 3)}</td><td className="py-1 pl-2 text-right font-mono text-slate-200">{fmt(r.dH, 3)}</td><td className="whitespace-nowrap py-1 pl-2 text-right font-mono font-bold text-white">{fmt(r.beta, 2)} <span className="font-normal text-slate-400">±{fmt(r.beta * r.rel, 2)}</span></td></>
                  : <td colSpan={3} className={`max-w-[220px] py-1 pl-2 text-right ${r.empty ? 'text-slate-500' : 'text-amber-300'}`}>{r.empty ? 'Empty' : r.error}</td>}
                <td className="py-1 pl-1 text-right"><button type="button" aria-label={`Remove test ${i + 1}`} onClick={() => onTests(tests.filter((_, j) => j !== i))} className="px-1 text-slate-500 hover:text-red-300">×</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-[160px_1fr_180px]">
        <button type="button" onClick={add} className="h-10 self-end rounded-lg border border-[#1f2b45] text-sm font-semibold text-[#38bdf8] hover:bg-white/5">+ Add test</button>
        <textarea rows={2} aria-label="Paste tests from a spreadsheet" onPaste={(e) => { e.preventDefault(); paste(e.clipboardData.getData('text')) }} value="" onChange={() => {}} placeholder={`Or paste rows from Excel: pH, O/A, ${light} feed, aqueous, organic, ${heavy} feed, aqueous, organic. Leave out both organic columns if you did not strip.`} className="w-full self-end rounded-md border border-dashed border-[#2a3a5c] bg-transparent px-2 py-1.5 text-xs text-slate-300 placeholder:text-slate-400 focus:border-[#93D419] focus:outline-none" />
        <Num label="Assay error, one analysis" unit="% rel." value={err} onChange={onErr} max={50} />
      </div>
      {msg && <p role="status" className="mt-2 text-xs text-slate-300">{msg}</p>}
      {s.n > 0 && (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Big label={`β ${heavy}/${light}, mean of ${s.n} ${s.n === 1 ? 'test' : 'tests'}`} value={fmt(s.mean, 2)} accent />
            <Big label="Lowest to highest test" value={`${fmt(s.lo, 2)} – ${fmt(s.hi, 2)}`} />
            <Big label="Stages to install over that range" value={a && b ? (a === b ? String(a) : `${Math.min(a, b)} – ${Math.max(a, b)}`) : '—'} />
          </div>
          <Charts s={s} light={light} heavy={heavy} />
          <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-slate-300">
            {s.mean <= 1 && <li className="text-amber-300">β is not above 1. Check that {light} and {heavy} are not swapped.</li>}
            {s.n < 3 && <li className="text-amber-300">Fewer than three tests. Repeat the contact before using this β for design.</li>}
            {weak.length > 0 && <li className="text-amber-300">Test {weak.join(', ')}: the assay error alone gives more than ±15% on β. Little metal was extracted, so analyse the stripped organic or raise the pH.</li>}
            {closures.length > 0 && <li className="text-amber-300">Test {Array.from(new Set(closures)).join(', ')}: feed and products differ by more than 5%. Check the assays, the volumes and the phase separation.</li>}
            {s.slopeL && s.slopeH && <li>Slope of log D against pH: {light} {fmt(s.slopeL.slope, 1)}, {heavy} {fmt(s.slopeH.slope, 1)}. An acidic extractant at low loading gives about 3; a lower slope is common when the organic is well loaded.</li>}
            {s.n > 1 && <li>Scatter between tests: {fmt(s.sd, 1)}% (one standard deviation).</li>}
          </ul>
        </>
      )}
    </section>
  )
}

/** Beta of each test, and log D against pH when pH was measured. */
function Charts({ s, light, heavy }: { s: ReturnType<typeof betaStats>; light: string; heavy: string }) {
  const used = s.all.flatMap(({ t, r }, i) => (t.on && r.ok ? [{ n: i + 1, ph: t.ph, r }] : []))
  const W = 420, H = 230, x0 = 46, x1 = 408, y0 = 186, y1 = 16
  const byPh = used.length > 1 && used.every((u) => u.ph !== null) && new Set(used.map((u) => u.ph)).size > 1
  const xs = used.map((u) => (byPh ? u.ph! : u.n)), mn = Math.min(...xs), mx = Math.max(...xs)
  const px = (v: number) => (mx === mn ? (x0 + x1) / 2 : x0 + 24 + ((v - mn) / (mx - mn)) * (x1 - x0 - 48))
  const top = Math.max(...used.map((u) => u.r.beta * (1 + u.r.rel))) * 1.08, low = Math.max(0, Math.min(...used.map((u) => u.r.beta * (1 - u.r.rel))) * 0.92)
  const py = (v: number) => y0 - ((v - low) / (top - low)) * (y0 - y1)
  const lg = used.flatMap((u) => [Math.log10(u.r.dL), Math.log10(u.r.dH)]), l0 = Math.min(...lg) - 0.15, l1 = Math.max(...lg) + 0.15
  const ly = (v: number) => y0 - ((v - l0) / (l1 - l0)) * (y0 - y1)
  const ticks = [0, 1, 2, 3].map((k) => k / 3)
  const frame = (label: (f: number) => string, title: string) => <>{ticks.map((f) => <g key={f}><path d={`M${x0} ${y0 - f * (y0 - y1)}H${x1}`} stroke="#24324f" /><text x={x0 - 7} y={y0 - f * (y0 - y1) + 4} fontSize="12" fill="#94a3b8" textAnchor="end">{label(f)}</text></g>)}
    {xs.map((v, i) => (xs.indexOf(v) === i ? <text key={i} x={px(v)} y={y0 + 18} fontSize="12" fill="#94a3b8" textAnchor="middle">{v}</text> : null))}<text x={(x0 + x1) / 2} y={H - 6} fontSize="12" fill="#94a3b8" textAnchor="middle">{title}</text></>
  return (
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      <figure><figcaption className="mb-1 text-xs font-semibold text-slate-300">β of each test. Bars: effect of the assay error. Line: mean</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Separation factor of ${used.length} tests, mean ${fmt(s.mean, 2)}`} className="w-full">
          {frame((f) => fmt(low + f * (top - low), 2), byPh ? 'Equilibrium pH' : 'Test')}
          <path d={`M${x0} ${py(s.mean)}H${x1}`} stroke="#93D419" strokeWidth="2" strokeDasharray="6 4" />
          {used.map((u, i) => <g key={u.n}><path d={`M${px(xs[i])} ${py(u.r.beta * (1 + u.r.rel))}V${py(Math.max(low, u.r.beta * (1 - u.r.rel)))}`} stroke="#94a3b8" strokeWidth="1.5" /><circle cx={px(xs[i])} cy={py(u.r.beta)} r="5" fill="#93D419"><title>{`Test ${u.n}: β ${fmt(u.r.beta, 2)}`}</title></circle></g>)}
        </svg></figure>
      {byPh && s.slopeL && s.slopeH && (
        <figure><figcaption className="mb-1 flex flex-wrap gap-x-4 text-xs font-semibold text-slate-300">Log D against pH <span className="flex items-center gap-1.5 font-normal"><i className="h-2 w-2 rounded-full bg-[#38bdf8]" />{light}</span><span className="flex items-center gap-1.5 font-normal"><i className="h-2 w-2 rounded-full bg-[#fbbf24]" />{heavy}</span></figcaption>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Log of the distribution ratio of ${light} and ${heavy} against pH`} className="w-full">
            {frame((f) => fmt(l0 + f * (l1 - l0), 1), 'Equilibrium pH')}
            {([[s.slopeL, '#38bdf8'], [s.slopeH, '#fbbf24']] as const).map(([m, c]) => <path key={c} d={`M${px(mn)} ${ly(m.at(mn))}L${px(mx)} ${ly(m.at(mx))}`} stroke={c} strokeWidth="1.5" strokeOpacity=".6" />)}
            {used.map((u, i) => <g key={u.n}><circle cx={px(xs[i])} cy={ly(Math.log10(u.r.dL))} r="4.5" fill="#38bdf8" /><circle cx={px(xs[i])} cy={ly(Math.log10(u.r.dH))} r="4.5" fill="#fbbf24" /></g>)}
          </svg></figure>
      )}
    </div>
  )
}
