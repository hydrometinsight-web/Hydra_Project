'use client'

import { useMemo } from 'react'
import { useSaved } from '../../calc/store'
import { SYSTEMS, cemNotes, cementation, ionOf, ionsFor, reductantsFor, type CemInput, type CemResult, type System } from '@/lib/hydrocore/cementation'
import { Num, Pick, Big, Note, card, fmt, fmtS } from './Tools'

const g3 = (v: number) => (!isFinite(v) ? '–' : v === 0 ? '0' : Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3 ? v.toExponential(1).replace('e', ' × 10^').replace('+', '') : String(+v.toPrecision(3)))
/** 4.4 × 10^-27 with a real superscript. */
const Sci = ({ v }: { v: number }) => { const [a, b] = g3(v).split('^'); return <>{a}{b && <sup>{b.replace('-', '−')}</sup>}</> }
const conc = (gl: number) => (gl >= 0.1 || gl === 0 ? { v: fmtS(gl, 2), u: 'g/L' } : gl >= 1e-6 ? { v: String(+(gl * 1000).toPrecision(2)), u: 'mg/L' } : { v: '< 0.001', u: 'mg/L' })

const EXAMPLES: [string, Partial<CemInput>][] = [
  ['Copper on iron', { system: 'simple', target: 'Cu', reductant: 'Fe', feedGL: 2, others: [], pH: 2, tempC: 25, dose: 1.5, size: 100, tanks: 3, minutes: 60, recovery: 95, oxygen: 8, fe3: 0.2, flow: 10, redGL: 0.5 }],
  ['Silver on copper', { system: 'simple', target: 'Ag', reductant: 'Cu', feedGL: 1.5, others: [{ id: 'Pb', gl: 0.5 }], pH: 1, tempC: 40, dose: 1.3, size: 45, tanks: 2, minutes: 60, recovery: 98, oxygen: 6, fe3: 0, flow: 1, redGL: 2 }],
  ['Cadmium on zinc', { system: 'simple', target: 'Cd', reductant: 'Zn', feedGL: 0.5, others: [{ id: 'Cu', gl: 0.3 }, { id: 'Ni', gl: 0.01 }], pH: 4, tempC: 60, dose: 3, size: 45, tanks: 3, minutes: 60, recovery: 99, oxygen: 4, fe3: 0, flow: 50, redGL: 140 }],
  ['Gold on zinc, cyanide', { system: 'cyanide', ligand: 0.005, target: 'AuCN', reductant: 'Zn', feedGL: 0.005, others: [{ id: 'AgCN', gl: 0.01 }], pH: 10.5, tempC: 25, dose: 60, size: 5, tanks: 3, minutes: 30, recovery: 98, oxygen: 0.5, fe3: 0, flow: 100, redGL: 0.02 }],
]

const mix = (a: string, b: string, t: number) => { const h = (c: string, i: number) => parseInt(c.slice(i, i + 2), 16); return `#${[1, 3, 5].map((i) => Math.round(h(a, i) + (h(b, i) - h(a, i)) * t).toString(16).padStart(2, '0')).join('')}` }

/** The tanks: the colour of the metal fades as it leaves the solution. */
function Tanks({ r, p }: { r: CemResult; p: CemInput }) {
  const n = r.tanksGL.length, W = 104, G = 34, X0 = 118, w = X0 + n * (W + G) + 130
  const feed = conc(p.feedGL)
  return (
    <svg data-tanks viewBox={`0 0 ${w} 218`} role="img" aria-label={`${n} tanks in series, ${r.ion.metal} from ${feed.v} ${feed.u} to ${conc(r.ions[0].c).v} ${conc(r.ions[0].c).u}`} className="mx-auto block w-full" style={{ maxWidth: w * 1.25 }}>
      <text x="8" y="74" fontSize="12" fill="#94a3b8">Feed</text><text x="8" y="91" fontSize="14" fontWeight="700" fill="#e2e8f0">{feed.v}</text><text x="8" y="106" fontSize="11" fill="#94a3b8">{feed.u} {r.ion.metal}</text>
      <path d={`M66 82H${X0 - 7}`} stroke="#94a3b8" strokeWidth="2.5" /><path d={`M${X0 - 9} 77l9 5-9 5z`} fill="#94a3b8" />
      <g>
        <path d={`M${X0 + 8} 6h34l-11 20h-12z`} fill="#94a3b8" fillOpacity=".25" stroke="#94a3b8" strokeWidth="1.5" /><path d={`M${X0 + 25} 28v28`} stroke="#94a3b8" strokeWidth="2" strokeDasharray="2 4" />
        <text x={X0 + 48} y="19" fontSize="12" fill="#cbd5e1">{r.red.id} powder {fmtS(r.fed, 1)} kg/h</text>
      </g>
      {r.tanksGL.map((c, i) => {
        const x = X0 + i * (W + G), y = 52 + i * 9, H = 104, t = 1 - Math.sqrt(Math.min(1, c / p.feedGL)), k = conc(c)
        return (
          <g key={i}>
            <path d={`M${x + 2} ${y + 14}H${x + W - 2}V${y + H - 8}q0 6-6 6H${x + 8}q-6 0-6-6z`} fill={mix(r.ion.color, '#dbe6ee', Math.min(1, t))} fillOpacity=".55" />
            <path d={`M${x + 4} ${y + H - 3}q${W / 2 - 4}-${8 + 14 * Math.min(1, t)} ${W - 8} 0z`} fill={r.ion.metal === 'Cu' ? '#b5653a' : mix(r.ion.color, '#3b4450', 0.35)} />
            <path d={`M${x} ${y}V${y + H - 6}q0 7 7 7H${x + W - 7}q7 0 7-7V${y}`} fill="none" stroke="#94a3b8" strokeWidth="2.5" />
            <path d={`M${x + W / 2} ${y - 8}V${y + 76}M${x + W / 2 - 17} ${y + 76}h34`} stroke="#94a3b8" strokeWidth="2.5" /><rect x={x + W / 2 - 7} y={y - 20} width="14" height="13" rx="2" fill="#64748b" />
            <rect x={x + 14} y={y + 30} width={W - 28} height="34" rx="5" fill="#0b1220" fillOpacity=".88" />
            <text x={x + W / 2} y={y + 45} fontSize="13" fontWeight="700" fill="#fff" textAnchor="middle">{k.v}</text><text x={x + W / 2} y={y + 58} fontSize="10.5" fill="#94a3b8" textAnchor="middle">{k.u} {r.ion.metal}</text>
            <text x={x + W / 2} y={y + H + 17} fontSize="11.5" fill="#94a3b8" textAnchor="middle">Tank {i + 1}</text>
            <path d={i < n - 1 ? `M${x + W} ${y + 18}h${G - 16}l8 9` : `M${x + W} ${y + 22}h26`} fill="none" stroke="#94a3b8" strokeWidth="2.5" />{i === n - 1 && <path d={`M${x + W + 24} ${y + 17}l9 5-9 5z`} fill="#94a3b8" />}
          </g>
        )
      })}
      <text x={w - 88} y={72 + (n - 1) * 9} fontSize="12" fill="#94a3b8">Cement</text><text x={w - 88} y={89 + (n - 1) * 9} fontSize="14" fontWeight="700" fill="#e2e8f0">{fmtS(r.solids, 1)} kg/h</text><text x={w - 88} y={104 + (n - 1) * 9} fontSize="11" fill="#94a3b8">{fmt(r.grade, 0)}% {r.ion.metal}, dry</text>
    </svg>
  )
}

/** Potentials at the feed concentrations: everything above the powder cements. */
function Series({ r }: { r: CemResult }) {
  const pts = [...r.ions.map((i) => ({ id: i.ion.id, label: i.ion.label, E: i.E, c: i.ion.color, on: i.reacts, red: false })), { id: 'red', label: `${r.red.ion} / ${r.red.id}`, E: r.Ered, c: '#93D419', on: true, red: true }].sort((a, b) => b.E - a.E)
  const hi = pts[0].E, lo = pts[pts.length - 1].E, pad = Math.max(0.08, (hi - lo) * 0.12), top = 16, bot = 214, y = (E: number) => top + ((hi + pad - E) / (hi - lo + 2 * pad)) * (bot - top)
  const ly = pts.map((p) => y(p.E)); for (let i = 1; i < ly.length; i++) ly[i] = Math.max(ly[i], ly[i - 1] + 17)
  const over = Math.max(0, ly[ly.length - 1] - 224); if (over) for (let i = ly.length - 1, m = 224; i >= 0; i--, m -= 17) ly[i] = Math.min(ly[i], m)
  const yr = y(r.Ered)
  return (
    <svg data-series viewBox="0 0 350 232" role="img" aria-label="Potential of each couple" className="mx-auto block w-full max-w-[460px]">
      {yr > top && <rect x="46" y={top} width="60" height={yr - top} fill="#93D419" fillOpacity=".12" />}
      <path d={`M76 ${top}V${bot}`} stroke="#475569" strokeWidth="1.5" />
      <text x="6" y="24" fontSize="11" fill="#94a3b8">noble</text><text x="6" y="214" fontSize="11" fill="#94a3b8">active</text>
      {pts.map((p, i) => (
        <g key={p.id}>
          <path d={`M46 ${y(p.E)}H106L128 ${ly[i]}`} fill="none" stroke={p.red ? '#93D419' : p.on ? '#cbd5e1' : '#475569'} strokeWidth={p.red ? 3 : 1.5} />
          {!p.red && <circle cx="76" cy={y(p.E)} r="5" fill={p.c} stroke="#0b1220" strokeWidth="1.5" />}
          <text x="134" y={ly[i] + 4} fontSize="12.5" fontWeight={p.red || p.id === r.ion.id ? 700 : 400} fill={p.red ? '#93D419' : p.on ? '#e2e8f0' : '#94a3b8'}>{p.label}</text>
          <text x="262" y={ly[i] + 4} fontSize="12" fill="#94a3b8" textAnchor="end">{p.E >= 0 ? '+' : '−'}{Math.abs(p.E).toFixed(2)} V</text>
          <text x="274" y={ly[i] + 4} fontSize="11.5" fill="#94a3b8">{p.red ? 'dissolves' : p.on ? 'cements' : 'stays'}</text>
        </g>
      ))}
    </svg>
  )
}

/** Metal in solution against residence time, for these tanks and for a batch. */
function Curve({ r, p }: { r: CemResult; p: CemInput }) {
  const X0 = 46, X1 = 420, Y0 = 194, Y1 = 14, want = p.feedGL * (1 - p.recovery / 100)
  const tMax = Math.max(p.minutes * 1.25, isFinite(r.time) && r.time < p.minutes * 6 ? r.time * 1.15 : 0)
  const x = (t: number) => X0 + (t / tMax) * (X1 - X0), y = (c: number) => Y0 - (c / p.feedGL) * (Y0 - Y1)
  const line = (n: number) => Array.from({ length: 81 }, (_, i) => { const t = (tMax * i) / 80; return `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(r.curve(n, t)).toFixed(1)}` }).join('')
  const step = [0.5, 1, 2, 5, 10, 20, 30, 60, 120, 240, 480, 960, 2400, 6000, 24000].find((s) => tMax / s <= 6) ?? tMax
  const now = r.ions[0].c
  return (
    <svg data-curve viewBox="0 0 440 232" role="img" aria-label={`${r.ion.metal} in solution against residence time`} className="mx-auto block w-full max-w-[620px]">
      {[0, 25, 50, 75, 100].map((v) => <g key={v}><path d={`M${X0} ${y((p.feedGL * v) / 100)}H${X1}`} stroke="#1f2b45" /><text x={X0 - 6} y={y((p.feedGL * v) / 100) + 4} fontSize="11" fill="#94a3b8" textAnchor="end">{v}</text></g>)}
      {Array.from({ length: Math.floor(tMax / step) + 1 }, (_, i) => <text key={i} x={x(i * step)} y={Y0 + 16} fontSize="11" fill="#94a3b8" textAnchor="middle">{+(i * step).toFixed(1)}</text>)}
      <text x={X1} y={Y0 + 32} fontSize="11.5" fill="#94a3b8" textAnchor="end">residence time, min</text><text x={X0} y={Y0 + 32} fontSize="11.5" fill="#94a3b8">% of {r.ion.metal} left in solution</text>
      <path d={`M${X0} ${y(want)}H${X1}`} stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="5 4" /><text x={X1} y={y(want) - 5} fontSize="11" fontWeight="700" fill="#cbd5e1" textAnchor="end">wanted {fmt(p.recovery, 1)}%</text>
      <path d={line(0)} fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 3" /><path d={line(p.tanks)} fill="none" stroke="#93D419" strokeWidth="2.5" />
      <circle cx={x(p.minutes)} cy={y(now)} r="5" fill="#93D419" stroke="#0b1220" strokeWidth="2" />
    </svg>
  )
}

export default function CementationTool() {
  const [system, setSystem] = useSaved('system', 'simple'), [ligand, setLigand] = useSaved('ligand', 3)
  const [target, setTarget] = useSaved('target', 'Cu'), [reductant, setRed] = useSaved('reductant', 'Fe')
  const [feedGL, setFeed] = useSaved('feedGL', 2), [others, setOthers] = useSaved<{ id: string; gl: number }[]>('others', [])
  const [redGL, setRedGL] = useSaved('redGL', 0.5), [flow, setFlow] = useSaved('flow', 10), [pH, setPH] = useSaved('pH', 2), [tempC, setT] = useSaved('tempC', 25)
  const [dose, setDose] = useSaved('dose', 1.5), [purity, setPurity] = useSaved('purity', 98), [size, setSize] = useSaved('size', 100)
  const [tanks, setTanks] = useSaved('tanks', 3), [minutes, setMin] = useSaved('minutes', 60), [recovery, setRec] = useSaved('recovery', 95)
  const [fe3, setFe3] = useSaved('fe3', 0.2), [oxygen, setO2] = useSaved('oxygen', 8), [acidShare, setAcid] = useSaved('acidShare', 10)
  const [factor, setFactor] = useSaved('factor', 1.5), [kLab, setKLab] = useSaved('kLab', 0)
  const [avail, setAvail] = useSaved('avail', 92), [price, setPrice] = useSaved('price', 1500)
  const sys = system as System, n = Math.min(8, Math.max(1, Math.round(tanks))), cn = sys === 'cyanide'
  const p: CemInput = useMemo(() => ({ system: sys, ligand, reductant, target, feedGL, others, redGL, flow, pH, tempC, dose, purity, size, tanks: n, minutes, recovery, fe3, oxygen, acidShare, factor, kLab }), [sys, ligand, reductant, target, feedGL, others, redGL, flow, pH, tempC, dose, purity, size, n, minutes, recovery, fe3, oxygen, acidShare, factor, kLab])
  const r = useMemo(() => cementation(p), [p])
  const compare = useMemo(() => reductantsFor(sys).map((m) => ({ m, r: cementation({ ...p, reductant: m.id }) })), [p, sys])

  const changeSystem = (s: string) => {
    const list = ionsFor(s as System), metal = ionOf(target)?.metal
    setSystem(s); setLigand(s === 'cyanide' ? 0.005 : 3)
    if (!list.some((i) => i.id === target)) setTarget((list.find((i) => i.metal === metal) ?? list[0]).id)
    setOthers(others.flatMap((o) => { const i = list.find((x) => x.metal === ionOf(o.id)?.metal); return i ? [{ ...o, id: i.id }] : [] }))
    if (s === 'cyanide') { setRed('Zn'); setPH(10.5) } else if (cn) setPH(2)
  }
  const load = (e: Partial<CemInput>) => {
    setSystem(e.system!); setLigand(e.ligand ?? 3); setTarget(e.target!); setRed(e.reductant!); setFeed(e.feedGL!); setOthers(e.others!); setRedGL(e.redGL!); setFlow(e.flow!); setPH(e.pH!); setT(e.tempC!)
    setDose(e.dose!); setSize(e.size!); setTanks(e.tanks!); setMin(e.minutes!); setRec(e.recovery!); setO2(e.oxygen!); setFe3(e.fe3!)
  }
  const ion = ionOf(target), left = ionsFor(sys).filter((i) => i.metal !== ion?.metal && i.metal !== reductant && !others.some((o) => o.id === i.id))
  const out = r.ok ? conc(r.ions[0].c) : null, year = 8760 * (avail / 100)
  const max = r.ok ? Math.max(...r.uses.map((u) => u.kgH), r.leftKg, 1e-12) : 1

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <section className={`${card} flex flex-col gap-4 self-start`}>
        <h2 className="text-sm font-bold">Solution</h2>
        <div>
          <div className="mb-1.5 text-xs font-semibold text-slate-300">Start from an example</div>
          <div className="flex flex-wrap gap-1.5">{EXAMPLES.map(([t, e]) => <button key={t} type="button" onClick={() => load(e)} className="h-8 rounded-md border border-[#1f2b45] px-2.5 text-xs font-semibold text-slate-300 hover:border-[#93D419] hover:text-white">{t}</button>)}</div>
        </div>
        <Pick label="Solution" value={system} onChange={changeSystem} options={SYSTEMS} />
        {sys !== 'simple' && <Num label={cn ? 'Free cyanide' : 'Free chloride'} unit="mol/L" value={ligand} onChange={setLigand} />}
        <Pick label="Metal to recover" value={target} onChange={(v) => { setTarget(v); setOthers(others.filter((o) => ionOf(o.id)?.metal !== ionOf(v)?.metal)); if (ionOf(v)?.metal === reductant) setRed('Fe') }} options={ionsFor(sys).map((i) => [i.id, `${i.name}, ${i.label}`])} />
        <Num label={`${ion?.metal ?? 'Metal'} in the feed`} unit="g/L" value={feedGL} onChange={setFeed} />
        <Num label="Flow" unit="m³/h" value={flow} onChange={setFlow} />
        <div className="grid grid-cols-2 gap-3"><Num label="pH" value={pH} onChange={setPH} max={14} /><Num label="Temperature" unit="°C" value={tempC} onChange={setT} max={99} /></div>
        <div>
          <div className="mb-1.5 text-xs font-semibold text-slate-300">Other metals in solution</div>
          <div className="flex flex-col gap-2">
            {others.map((o, i) => (
              <div key={o.id} className="flex items-end gap-2">
                <div className="min-w-0 flex-1"><Num label={ionOf(o.id)?.label ?? o.id} unit="g/L" value={o.gl} onChange={(v) => setOthers(others.map((q, j) => (j === i ? { ...q, gl: v } : q)))} /></div>
                <button type="button" aria-label={`Remove ${ionOf(o.id)?.name}`} onClick={() => setOthers(others.filter((_, j) => j !== i))} className="h-10 px-2 text-slate-400 hover:text-red-300">×</button>
              </div>
            ))}
            {left.length > 0 && (
              <select aria-label="Add a metal" value="" onChange={(e) => e.target.value && setOthers([...others, { id: e.target.value, gl: 0.1 }])} className="h-10 rounded-lg border border-dashed border-[#1f2b45] bg-[#0b1220] px-3 text-sm font-semibold text-slate-300 focus:border-[#93D419] focus:outline-none">
                <option value="">+ Add metal</option>{left.map((i) => <option key={i.id} value={i.id}>{i.name}, {i.label}</option>)}
              </select>
            )}
          </div>
        </div>
        <h2 className="border-t border-[#1f2b45] pt-4 text-sm font-bold">Powder and tanks</h2>
        <Pick label="Cementing metal" value={reductant} onChange={(v) => { setRed(v); setOthers(others.filter((o) => ionOf(o.id)?.metal !== v)) }} options={reductantsFor(sys).filter((m) => m.id !== ion?.metal).map((m) => [m.id, m.name])} />
        <Num label="Powder dose" unit="× stoichiometric" value={dose} onChange={setDose} />
        <div className="grid grid-cols-2 gap-3"><Num label="Particle size" unit="µm" value={size} onChange={setSize} /><Num label="Metallic" unit="%" value={purity} onChange={setPurity} max={100} /></div>
        <div className="grid grid-cols-2 gap-3"><Num label="Tanks, 1 to 8" value={tanks} onChange={setTanks} min={1} max={8} /><Num label="Total time" unit="min" value={minutes} onChange={setMin} /></div>
        <Num label="Wanted recovery" unit="%" value={recovery} onChange={setRec} max={99.99} />
        <details className="border-t border-[#1f2b45] pt-3">
          <summary className="cursor-pointer text-xs font-semibold text-slate-300 hover:text-white">Side reactions, rate and cost</summary>
          <div className="mt-3 flex flex-col gap-4">
            <Num label={`${reductant} already in solution`} unit="g/L" value={redGL} onChange={setRedGL} />
            {!cn && <Num label="Fe³⁺" unit="g/L" value={fe3} onChange={setFe3} />}
            <Num label="Dissolved oxygen" unit="mg/L" value={oxygen} onChange={setO2} />
            {!cn && <Num label="Free acid that dissolves powder" unit="%" value={acidShare} onChange={setAcid} max={100} />}
            <Num label="Rate factor over a still sphere" value={factor} onChange={setFactor} />
            <Num label="Measured k, 0 to use theory" unit="10⁻⁵ m/s" value={kLab} onChange={setKLab} />
            <Num label="Availability" unit="%" value={avail} onChange={setAvail} max={100} />
            <Num label="Powder price" unit="$/t" value={price} onChange={setPrice} />
          </div>
        </details>
        <Note>Example values, price included; replace them with your own.</Note>
      </section>

      <div className="flex min-w-0 flex-col gap-5">
        {!r.ok || !out ? <section role="alert" className={`${card} text-sm text-amber-300`}>{!r.ok && r.error}</section> : (
          <>
            <section className={card}>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-sm font-bold">{r.ion.name} on {r.red.name.toLowerCase()}</h2><span className="font-mono text-xs text-slate-400">{equation(r)}</span></div>
              <div className="overflow-x-auto"><div style={{ minWidth: 300 + n * 100 }}><Tanks r={r} p={p} /></div></div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Big label={`${r.ion.metal} recovery`} value={fmt(r.ions[0].recovery, 1)} unit="%" accent />
                <Big label={`${r.ion.metal} left`} value={out.v} unit={out.u} />
                <Big label={`Time for ${fmt(recovery, 1)}%`} value={isFinite(r.time) && !r.short ? fmt(r.time, 0) : '–'} unit="min" />
                <Big label="Tank volume, all tanks" value={fmt(r.volume, 1)} unit="m³" />
                <Big label={`${r.red.id} powder`} value={fmtS(r.fed, 1)} unit="kg/h" />
                <Big label="Powder per kg metal" value={fmt(r.perKg, 2)} unit={`kg/kg ${r.ion.metal}`} />
                <Big label={`${r.ion.metal} recovered`} value={fmtS((r.ions[0].kgH * year) / 1000, 1)} unit="t/y" />
                <Big label="Powder cost" value={fmtS((r.fed * year * price) / 1e6, 1)} unit="k$/y" />
              </div>
              {cemNotes(p, r).length > 0 && <ul className="mt-4 space-y-1.5 text-xs leading-relaxed text-amber-200">{cemNotes(p, r).map((t) => <li key={t}>⚠ {t}</li>)}</ul>}
            </section>

            <div className="grid gap-5 xl:grid-cols-2">
              <section className={card}>
                <h2 className="mb-1 text-sm font-bold">Will it react?</h2>
                <p className="mb-3 text-xs text-slate-400">Potentials in this solution. Metals above the powder cement.</p>
                <Series r={r} />
                <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-[#1f2b45] pt-3 text-xs">
                  <div><dt className="text-slate-400">Driving voltage</dt><dd className="mt-0.5 font-mono text-sm text-white">{fmt(r.dE, 2)} V</dd></div>
                  <div><dt className="text-slate-400">ΔG° per mol {r.ion.metal}</dt><dd className="mt-0.5 font-mono text-sm text-white">{fmt(r.dG0, 0)} kJ</dd></div>
                  <div><dt className="text-slate-400">Left at equilibrium</dt><dd className="mt-0.5 font-mono text-sm text-white">{r.ions[0].reacts ? <><Sci v={r.ions[0].ceq} /> g/L</> : 'all'}</dd></div>
                </dl>
              </section>
              <section className={card}>
                <h2 className="mb-1 text-sm font-bold">How fast?</h2>
                <p className="mb-3 text-xs text-slate-400"><b className="text-[#93D419]">Green</b>: {n} {n === 1 ? 'tank' : 'tanks'}. Dashed: a batch, or a plug-flow reactor.{r.short ? ' The curves assume enough powder; the dot is the result with your dose.' : ''}</p>
                <Curve r={r} p={p} />
                <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-[#1f2b45] pt-3 text-xs">
                  <div><dt className="text-slate-400">Rate constant k</dt><dd className="mt-0.5 font-mono text-sm text-white">{fmt(r.k * 1e5, 1)} × 10⁻⁵ m/s</dd></div>
                  <div><dt className="text-slate-400">Powder surface</dt><dd className="mt-0.5 font-mono text-sm text-white">{fmt(r.area, 1)} m²/m³</dd></div>
                  <div><dt className="text-slate-400">Batch time for {fmt(recovery, 1)}%</dt><dd className="mt-0.5 font-mono text-sm text-white">{isFinite(r.batch) ? `${fmt(r.batch, 0)} min` : '–'}</dd></div>
                </dl>
              </section>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <section className={card}>
                <h2 className="mb-3 text-sm font-bold">Where the {r.red.name.toLowerCase()} goes</h2>
                <div className="flex flex-col gap-1">
                  {[...r.uses.map((u, i) => ({ ...u, main: i === 0 })), { key: 'left', label: 'Left in the cement', kgH: r.leftKg, main: false }].map((u) => (
                    <div key={u.key} className="grid h-8 grid-cols-[150px_1fr_84px] items-center gap-3 text-xs">
                      <span className="text-slate-300">{u.label}</span><span className="h-3"><span className={`block h-full min-w-[2px] rounded-r ${u.main ? 'bg-[#93D419]' : 'bg-slate-500'}`} style={{ width: `${(u.kgH / max) * 100}%` }} /></span><span className="text-right font-mono text-white">{fmtS(u.kgH, 2)} kg/h</span>
                    </div>
                  ))}
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-[#1f2b45] pt-3 text-xs">
                  <div><dt className="text-slate-400">Stoichiometric</dt><dd className="mt-0.5 font-mono text-sm text-white">{fmt(r.stoi, 3)} kg/kg</dd></div>
                  <div><dt className="text-slate-400">{r.red.id} in the solution out</dt><dd className="mt-0.5 font-mono text-sm text-white">{fmtS(r.redOut, 2)} g/L</dd></div>
                  <div><dt className="text-slate-400">{cn ? 'pH' : 'Hydrogen'}</dt><dd className="mt-0.5 font-mono text-sm text-white">{cn ? fmt(pH, 1) : `${fmtS(r.h2, 2)} m³/h`}</dd></div>
                </dl>
              </section>
              <section className={`${card} overflow-x-auto`}>
                <h2 className="mb-3 text-sm font-bold">Metals</h2>
                <table className="w-full min-w-[380px] text-sm">
                  <thead><tr className="text-xs text-slate-400">{['Ion', 'In, g/L', 'Out, g/L', 'Cemented', 'kg/h'].map((h, i) => <th key={h} className={`pb-2 font-semibold ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
                  <tbody>{r.ions.map((i) => <tr key={i.ion.id} className="border-t border-[#1f2b45]"><td className="py-2 text-slate-300">{i.ion.label}</td><td className="py-2 text-right font-mono text-white"><Sci v={i.c0} /></td><td className="py-2 text-right font-mono text-white">{i.c < 1e-6 ? '< 0.000001' : <Sci v={i.c} />}</td><td className="py-2 text-right font-mono text-white">{i.reacts ? `${fmt(i.recovery, 1)}%` : 'no'}</td><td className="py-2 text-right font-mono text-white">{fmtS(i.kgH, 2)}</td></tr>)}</tbody>
                </table>
              </section>
            </div>

            {!cn && (
              <section className={`${card} overflow-x-auto`}>
                <h2 className="text-sm font-bold">Compare cementing metals</h2>
                <p className="mb-3 mt-1 text-xs text-slate-400">Same solution, dose and particle size. Select a row to use it.</p>
                <table className="w-full min-w-[520px] text-sm">
                  <thead><tr className="text-xs text-slate-400">{['Metal', `kg per kg ${r.ion.metal}`, 'Driving voltage, V', 'Left at equilibrium, g/L', `Time for ${fmt(recovery, 1)}%, min`].map((h, i) => <th key={h} className={`pb-2 font-semibold ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
                  <tbody>{compare.filter((c) => c.m.id !== r.ion.metal).map(({ m, r: q }) => {
                    const on = m.id === reductant, td = `py-2 text-right font-mono ${on ? 'font-bold text-white' : 'text-slate-300'}`
                    return <tr key={m.id} className={`border-t border-[#1f2b45] ${on ? 'bg-white/5' : ''}`}><td className="py-2"><button type="button" aria-pressed={on} onClick={() => { setRed(m.id); setOthers(others.filter((o) => ionOf(o.id)?.metal !== m.id)) }} className={`font-semibold ${on ? 'text-[#93D419]' : 'text-slate-200 hover:text-white hover:underline'}`}>{m.name}</button></td>{q.ok && <><td className={td}>{fmt(q.stoi, 3)}</td><td className={td}>{fmt(q.dE, 2)}</td><td className={td}>{q.ions[0].reacts ? <Sci v={q.ions[0].ceq} /> : 'no reaction'}</td><td className={td}>{isFinite(q.time) ? fmt(q.time, 0) : '–'}</td></>}</tr>
                  })}</tbody>
                </table>
              </section>
            )}
          </>
        )}
        <Note>Theory only: Nernst potentials with concentrations in place of activities, standard potentials at 25 °C, and a rate set by mass transfer to spheres of one size (Sh = 2 + 0.6 Re½ Sc⅓). Real powder is rougher, and deposits can speed up or block the reaction, so confirm the time and the powder dose with a laboratory test. Cementation can release hydrogen, and very toxic arsine or stibine when arsenic or antimony is in solution: provide ventilation and gas detection.</Note>
      </div>
    </div>
  )
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
function equation(r: CemResult) {
  const g = gcd(r.ion.n, r.red.n), a = r.red.n / g, b = r.ion.n / g, k = (n: number) => (n > 1 ? `${n} ` : ''), L = r.ion.lig ? (r.ion.label.includes('CN') ? 'CN⁻' : 'Cl⁻') : ''
  const free = a * r.ion.lig - b * r.red.lig
  return `${k(a)}${r.ion.label} + ${k(b)}${r.red.id} → ${k(a)}${r.ion.metal} + ${k(b)}${r.red.ion}${free > 0 ? ` + ${k(free)}${L}` : ''}`
}
