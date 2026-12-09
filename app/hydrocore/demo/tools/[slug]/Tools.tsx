'use client'

import { useEffect, useMemo, useState } from 'react'
import { METALS, REAGENTS, electrowinning, currentFor, neutralisation, slurry, sxStages, isoOrg, type IsoPoint } from '@/lib/hydrocore/calcs'

const card = 'rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5'
const fmt = (v: number, d = 2) =>
  !isFinite(v) ? '—' : Math.abs(v) >= 1000 ? v.toLocaleString('en-GB', { maximumFractionDigits: 0 }) : v.toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: Math.abs(v) < 10 ? Math.min(d, 2) : 0 })

function Num({ label, unit, value, onChange, min = 0, max, step }: { label: string; unit?: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number }) {
  const [t, setT] = useState(String(value))
  useEffect(() => { if (Number(t) !== value) setT(String(value)) }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
      {label}
      <span className="flex h-10 items-center rounded-lg border border-[#1f2b45] bg-[#0b1220] focus-within:border-[#93D419]">
        <input
          inputMode="decimal"
          value={t}
          step={step}
          onChange={(e) => {
            setT(e.target.value)
            const v = Number(e.target.value.replace(',', '.'))
            if (isFinite(v) && v >= min && (max === undefined || v <= max)) onChange(v)
          }}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-right font-mono text-sm font-normal text-white focus:outline-none"
        />
        {unit && <span className="pr-3 text-xs font-normal text-slate-500">{unit}</span>}
      </span>
    </label>
  )
}

function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm font-normal text-white focus:border-[#93D419] focus:outline-none">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  )
}

function Big({ label, value, unit, accent }: { label: string; value: string; unit?: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-[#1f2b45] bg-[#0b1220] p-4">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`mt-1 font-mono text-2xl font-semibold ${accent ? 'text-[#93D419]' : 'text-white'}`}>{value}<span className="ml-1.5 text-sm font-normal text-slate-400">{unit}</span></div>
    </div>
  )
}

const Note = ({ children }: { children: React.ReactNode }) => <p className="text-xs leading-relaxed text-slate-500">{children}</p>

/* ---------- Electrowinning ---------- */
export function EwTool() {
  const [metal, setMetal] = useState('Cu')
  const [currentA, setI] = useState(30000)
  const [cells, setCells] = useState(100)
  const [ce, setCe] = useState(92)
  const [voltage, setV] = useState(2.0)
  const [hours, setH] = useState(24)
  const [target, setTarget] = useState(50)
  const r = electrowinning({ metal, currentA, cells, ce, voltage, hoursPerDay: hours })
  const need = currentFor({ metal, tPerDay: target, cells, ce, hoursPerDay: hours })
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <section className={`${card} flex flex-col gap-4`}>
        <h2 className="text-sm font-bold">Inputs</h2>
        <Pick label="Metal" value={metal} onChange={setMetal} options={Object.entries(METALS).map(([k, m]) => [k, `${m.name} (${k}, n = ${m.n})`])} />
        <Num label="Current per cell" unit="A" value={currentA} onChange={setI} />
        <Num label="Number of cells" value={cells} onChange={setCells} />
        <Num label="Current efficiency" unit="%" value={ce} onChange={setCe} max={100} />
        <Num label="Cell voltage" unit="V" value={voltage} onChange={setV} />
        <Num label="Operating time" unit="h/day" value={hours} onChange={setH} max={24} />
        <Note>Example values; replace them with your plant&apos;s figures.</Note>
      </section>
      <div className="flex flex-col gap-5">
        <section className={card}>
          <h2 className="mb-3 text-sm font-bold">Production</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Big label="Metal plated" value={fmt(r.kgPerHour, 1)} unit="kg/h" accent />
            <Big label="Per day" value={fmt(r.tPerDay, 2)} unit="t/d" />
            <Big label="Per year (365 d)" value={fmt(r.tPerYear, 0)} unit="t/y" />
            <Big label="Specific energy" value={fmt(r.kWhPerT, 0)} unit="kWh/t" />
            <Big label="Rectifier DC power" value={fmt(r.powerKW, 0)} unit="kW" />
            <Big label="Yield at this CE" value={fmt(r.gPerAh, 3)} unit="g/Ah" />
          </div>
        </section>
        <section className={card}>
          <h2 className="mb-3 text-sm font-bold">Current needed for a target</h2>
          <div className="grid items-end gap-3 sm:grid-cols-[220px_1fr]">
            <Num label="Target production" unit="t/d" value={target} onChange={setTarget} />
            <Big label={`Current per cell, ${cells} cells`} value={fmt(need, 0)} unit="A" />
          </div>
        </section>
        <Note>m = I·t·M·CE / (n·F), F = 96,485 C/mol. Energy per tonne = V·n·F / (M·CE). Parasitic reactions, short circuits and stripping losses are all inside the current efficiency.</Note>
      </div>
    </div>
  )
}

/* ---------- Neutralisation ---------- */
export function NeutTool() {
  const [flow, setFlow] = useState(100)
  const [acid, setAcid] = useState(10)
  const [reagent, setReagent] = useState('CaCO3')
  const [purity, setPurity] = useState(95)
  const [util, setUtil] = useState(90)
  const r = neutralisation({ flowM3h: flow, acidGL: acid, reagent, purity, utilisation: util })
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <section className={`${card} flex flex-col gap-4`}>
        <h2 className="text-sm font-bold">Inputs</h2>
        <Num label="Solution flow" unit="m³/h" value={flow} onChange={setFlow} />
        <Num label="Free acid, H2SO4" unit="g/L" value={acid} onChange={setAcid} />
        <Pick label="Reagent" value={reagent} onChange={setReagent} options={Object.entries(REAGENTS).map(([k, x]) => [k, x.name])} />
        <Num label="Reagent purity" unit="%" value={purity} onChange={setPurity} max={100} />
        <Num label="Utilisation" unit="%" value={util} onChange={setUtil} max={100} />
        <Note>Example values; replace them with your own.</Note>
      </section>
      <div className="flex flex-col gap-5">
        <section className={card}>
          <h2 className="mb-3 text-sm font-bold">Result</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Big label="Acid to neutralise" value={fmt(r.acidKgH, 0)} unit="kg/h" />
            <Big label="Reagent as delivered" value={fmt(r.reagentKgH, 0)} unit="kg/h" accent />
            <Big label="Per day" value={fmt(r.reagentTPerDay, 1)} unit="t/d" />
            <Big label="Reagent per acid" value={fmt(r.ratio, 2)} unit="kg/kg" />
            <Big label="Gypsum formed" value={r.gypsumKgH ? fmt(r.gypsumKgH, 0) : '—'} unit={r.gypsumKgH ? 'kg/h' : ''} />
            <Big label="CO2 released" value={r.co2KgH ? fmt(r.co2KgH, 0) : '—'} unit={r.co2KgH ? 'kg/h' : ''} />
          </div>
        </section>
        <Note>Stoichiometry: H2SO4 + CaCO3 → CaSO4·2H2O + CO2; 1 mol of Ca or Mg base, or 2 mol NaOH, per mol of acid. Metals that precipitate as hydroxides (Fe, Al, Cu) consume extra base and are not included yet.</Note>
      </div>
    </div>
  )
}

/* ---------- Slurry ---------- */
export function SlurryTool() {
  const [cw, setCw] = useState(40)
  const [sgs, setSgs] = useState(2.7)
  const [sgl, setSgl] = useState(1.0)
  const [dry, setDry] = useState(100)
  const r = slurry({ solidsPct: cw, sgSolids: sgs, sgLiquid: sgl, drySolidsTh: dry })
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <section className={`${card} flex flex-col gap-4`}>
        <h2 className="text-sm font-bold">Inputs</h2>
        <Num label="Solids, by mass" unit="% w/w" value={cw} onChange={setCw} max={99} />
        <Num label="Solids SG" value={sgs} onChange={setSgs} />
        <Num label="Liquid SG" value={sgl} onChange={setSgl} />
        <Num label="Dry solids rate" unit="t/h" value={dry} onChange={setDry} />
      </section>
      <div className="flex flex-col gap-5">
        <section className={card}>
          <h2 className="mb-3 text-sm font-bold">Result</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Big label="Slurry SG" value={fmt(r.sg, 3)} accent />
            <Big label="Solids, by volume" value={fmt(r.volPct, 1)} unit="% v/v" />
            <Big label="Solids in slurry" value={fmt(r.solidsGL, 0)} unit="g/L" />
            <Big label="Slurry mass flow" value={fmt(r.slurryTh, 1)} unit="t/h" />
            <Big label="Slurry volume flow" value={fmt(r.slurryM3h, 1)} unit="m³/h" />
            <Big label="Liquid flow" value={fmt(r.liquidM3h, 1)} unit="m³/h" />
          </div>
        </section>
        <Note>SG of slurry = 1 / (Cw/SGs + (1 − Cw)/SGl). Volume fraction = Cw · SGslurry / SGs.</Note>
      </div>
    </div>
  )
}

/* ---------- SX staging ---------- */
const EXAMPLE_ISO: IsoPoint[] = [
  { aq: 0.1, org: 1.5 }, { aq: 0.3, org: 4.0 }, { aq: 0.6, org: 6.5 }, { aq: 1.0, org: 8.2 },
  { aq: 2.0, org: 10.2 }, { aq: 3.0, org: 11.2 }, { aq: 4.0, org: 11.8 }, { aq: 6.0, org: 12.4 },
]

export function SxTool() {
  const [pts, setPts] = useState<IsoPoint[]>(EXAMPLE_ISO)
  const [feed, setFeed] = useState(3)
  const [raff, setRaff] = useState(0.3)
  const [oa, setOa] = useState(0.4)
  const [barren, setBarren] = useState(1.0)
  const r = useMemo(() => sxStages({ pts, feedAq: feed, raffAq: raff, oa, barrenOrg: barren }), [pts, feed, raff, oa, barren])
  const sorted = [...pts].sort((a, b) => a.aq - b.aq)

  // chart
  const W = 620, H = 400, L = 56, B = 44, T = 16, R = 16
  const xMax = Math.max(feed, ...sorted.map((p) => p.aq)) * 1.05
  const yMax = Math.max(r.loaded, ...sorted.map((p) => p.org)) * 1.1
  const sx = (v: number) => L + (v / xMax) * (W - L - R)
  const sy = (v: number) => H - B - (v / yMax) * (H - B - T)
  const isoPath = Array.from({ length: 80 }, (_, i) => { const a = (xMax * i) / 79; return `${i ? 'L' : 'M'}${sx(a).toFixed(1)} ${sy(isoOrg(sorted, a)).toFixed(1)}` }).join('')
  const ticks = (max: number) => { const step = max > 8 ? 2 : max > 4 ? 1 : 0.5; return Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => +(i * step).toFixed(2)) }
  const stepPath = r.steps.flat().map((p, i) => `${i ? 'L' : 'M'}${sx(p.aq).toFixed(1)} ${sy(p.org).toFixed(1)}`).join('')

  return (
    <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
      <div className="flex flex-col gap-5">
        <section className={`${card} flex flex-col gap-4`}>
          <h2 className="text-sm font-bold">Operating conditions</h2>
          <div className="grid grid-cols-2 gap-3">
            <Num label="PLS, metal" unit="g/L" value={feed} onChange={setFeed} />
            <Num label="Target raffinate" unit="g/L" value={raff} onChange={setRaff} />
            <Num label="O/A ratio" value={oa} onChange={setOa} />
            <Num label="Barren organic" unit="g/L" value={barren} onChange={setBarren} />
          </div>
        </section>
        <section className={card}>
          <div className="mb-3 flex items-center">
            <h2 className="text-sm font-bold">Extraction isotherm</h2>
            <button type="button" onClick={() => setPts(EXAMPLE_ISO)} className="ml-auto text-xs text-slate-400 hover:text-white">Reset example</button>
          </div>
          <table className="w-full text-xs">
            <thead><tr className="text-slate-500"><th className="pb-1 text-left font-semibold">#</th><th className="pb-1 text-right font-semibold">Aqueous g/L</th><th className="pb-1 text-right font-semibold">Organic g/L</th><th /></tr></thead>
            <tbody>
              {pts.map((p, i) => (
                <tr key={i}>
                  <td className="py-1 text-slate-500">{i + 1}</td>
                  <td className="py-1 pl-2"><IsoIn value={p.aq} onChange={(v) => setPts(pts.map((q, j) => (j === i ? { ...q, aq: v } : q)))} label={`Point ${i + 1} aqueous`} /></td>
                  <td className="py-1 pl-2"><IsoIn value={p.org} onChange={(v) => setPts(pts.map((q, j) => (j === i ? { ...q, org: v } : q)))} label={`Point ${i + 1} organic`} /></td>
                  <td className="py-1 pl-1 text-right"><button type="button" aria-label={`Remove point ${i + 1}`} onClick={() => setPts(pts.filter((_, j) => j !== i))} className="px-1 text-slate-500 hover:text-red-300">×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={() => setPts([...pts, { aq: (sorted[sorted.length - 1]?.aq ?? 0) + 1, org: sorted[sorted.length - 1]?.org ?? 0 }])} className="mt-3 h-9 w-full rounded-md border border-[#1f2b45] text-sm font-semibold text-[#38bdf8] hover:bg-white/5">+ Add point</button>
          <p className="mt-3 text-xs text-slate-500">The points shown are an example isotherm. Paste your own shake-out test results.</p>
        </section>
      </div>
      <div className="flex flex-col gap-5">
        <section className={card}>
          <h2 className="mb-2 text-sm font-bold">McCabe-Thiele diagram</h2>
          <svg role="img" aria-label="McCabe-Thiele diagram" viewBox={`0 0 ${W} ${H}`} className="w-full">
            {ticks(yMax).map((v) => <g key={`y${v}`}><line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke="#1f2b45" /><text x={L - 8} y={sy(v) + 4} textAnchor="end" fontSize="11" fill="#94a3b8" fontFamily="ui-monospace, monospace">{v}</text></g>)}
            {ticks(xMax).map((v) => <text key={`x${v}`} x={sx(v)} y={H - B + 18} textAnchor="middle" fontSize="11" fill="#94a3b8" fontFamily="ui-monospace, monospace">{v}</text>)}
            <path d={`M${L} ${T}V${H - B}H${W - R}`} stroke="#475569" fill="none" />
            <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" fontSize="12" fill="#cbd5e1">Aqueous, g/L</text>
            <text x={14} y={(T + H - B) / 2} textAnchor="middle" fontSize="12" fill="#cbd5e1" transform={`rotate(-90 14 ${(T + H - B) / 2})`}>Organic, g/L</text>
            <path d={isoPath} stroke="#93D419" strokeWidth="2.5" fill="none" />
            {sorted.map((p, i) => <circle key={i} cx={sx(p.aq)} cy={sy(p.org)} r="3.5" fill="#0b1220" stroke="#93D419" strokeWidth="2" />)}
            <line x1={sx(raff)} y1={sy(barren)} x2={sx(feed)} y2={sy(r.loaded)} stroke="#38bdf8" strokeWidth="2.5" />
            {stepPath && <path d={stepPath} stroke="#fff" strokeWidth="1.5" fill="none" />}
            {r.steps.map((s, i) => <text key={i} x={sx(s[1].aq) - 6} y={sy(s[1].org) - 6} textAnchor="end" fontSize="11" fill="#fff" fontFamily="ui-monospace, monospace">{i + 1}</text>)}
            <g fontSize="11" fill="#cbd5e1"><line x1={W - 200} x2={W - 182} y1={T + 12} y2={T + 12} stroke="#93D419" strokeWidth="2.5" /><text x={W - 176} y={T + 16}>Isotherm</text><line x1={W - 110} x2={W - 92} y1={T + 12} y2={T + 12} stroke="#38bdf8" strokeWidth="2.5" /><text x={W - 86} y={T + 16}>Operating line</text></g>
          </svg>
        </section>
        <section className={card}>
          {r.ok ? (
            <div className="grid gap-3 sm:grid-cols-4">
              <Big label="Theoretical stages" value={fmt(r.stages, 2)} accent />
              <Big label="Stages to install" value={String('wholeStages' in r ? r.wholeStages : Math.ceil(r.stages))} />
              <Big label="Loaded organic" value={fmt(r.loaded, 2)} unit="g/L" />
              <Big label="Extraction" value={fmt(((feed - raff) / feed) * 100, 1)} unit="%" />
            </div>
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-sm text-amber-200">{r.errors.map((e) => <li key={e}>{e}</li>)}</ul>
          )}
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Counter-current extraction, stepped from the feed end. Operating line: organic = barren + (aqueous − raffinate) / (O/A). Real mixer-settlers reach 85–95% of equilibrium, so allow for stage efficiency when choosing the number of stages.
          </p>
        </section>
      </div>
    </div>
  )
}

function IsoIn({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const [t, setT] = useState(String(value))
  useEffect(() => { if (Number(t) !== value) setT(String(value)) }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      value={t}
      onChange={(e) => { setT(e.target.value); const v = Number(e.target.value.replace(',', '.')); if (isFinite(v) && v >= 0) onChange(v) }}
      className="h-8 w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-right font-mono text-xs text-white focus:border-[#93D419] focus:outline-none"
    />
  )
}
