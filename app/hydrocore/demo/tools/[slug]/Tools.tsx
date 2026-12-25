'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSaved } from '../../calc/store'
import { METALS, REAGENTS, electrowinning, currentFor, neutralisation, slurry, type IsoPoint } from '@/lib/hydrocore/calcs'

export const card = 'rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5'
export const fmt = (v: number, d = 2) =>
  !isFinite(v) ? '—' : Math.abs(v) >= 1000 ? v.toLocaleString('en-GB', { maximumFractionDigits: 0 }) : v.toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: Math.abs(v) < 10 ? Math.min(d, 2) : 0 })

/** Like fmt, but keeps two figures below 1, so a small plant does not read as zero. */
export const fmtS = (v: number, d = 2) => (v !== 0 && Math.abs(v) < 1 ? String(+v.toPrecision(2)) : fmt(v, Math.abs(v) < 10 ? Math.max(d, 1) : d))

export function Num({ label, unit, value, onChange, min = 0, max, step }: { label: string; unit?: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number }) {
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

export function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm font-normal text-white focus:border-[#93D419] focus:outline-none">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  )
}

export function Big({ label, value, unit, accent }: { label: string; value: string; unit?: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-[#1f2b45] bg-[#0b1220] p-4">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`mt-1 font-mono text-2xl font-semibold ${accent ? 'text-[#93D419]' : 'text-white'}`}>{value}<span className="ml-1.5 text-sm font-normal text-slate-400">{unit}</span></div>
    </div>
  )
}

export const Note = ({ children }: { children: React.ReactNode }) => <p className="text-xs leading-relaxed text-slate-500">{children}</p>

/* ---------- Electrowinning ---------- */
export function EwTool() {
  const [metal, setMetal] = useSaved('metal', 'Cu')
  const [currentA, setI] = useSaved('currentA', 30000)
  const [cells, setCells] = useSaved('cells', 100)
  const [ce, setCe] = useSaved('ce', 92)
  const [voltage, setV] = useSaved('voltage', 2.0)
  const [hours, setH] = useSaved('hours', 24)
  const [target, setTarget] = useSaved('target', 50)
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
  const [flow, setFlow] = useSaved('flow', 100)
  const [acid, setAcid] = useSaved('acid', 10)
  const [reagent, setReagent] = useSaved('reagent', 'CaCO3')
  const [purity, setPurity] = useSaved('purity', 95)
  const [util, setUtil] = useSaved('util', 90)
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
  const [cw, setCw] = useSaved('cw', 40)
  const [sgs, setSgs] = useSaved('sgs', 2.7)
  const [sgl, setSgl] = useSaved('sgl', 1.0)
  const [dry, setDry] = useSaved('dry', 100)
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
export const EXAMPLE_ISO: IsoPoint[] = [
  { aq: 0.1, org: 1.5 }, { aq: 0.3, org: 4.0 }, { aq: 0.6, org: 6.5 }, { aq: 1.0, org: 8.2 },
  { aq: 2.0, org: 10.2 }, { aq: 3.0, org: 11.2 }, { aq: 4.0, org: 11.8 }, { aq: 6.0, org: 12.4 },
]

export function IsoIn({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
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
