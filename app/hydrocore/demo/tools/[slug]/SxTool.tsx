'use client'

import { useMemo, useRef, useState } from 'react'
import { useCalc, useSaved } from '../../calc/store'
import { isoOrg, type IsoPoint } from '@/lib/hydrocore/calcs'
import { extractionStages, stripStages, minOA, oaSweep, effectiveIso, fitModel, r2, DEFAULT_MODEL, scrubCircuit, DEFAULT_SCRUB, type ScrubCase, type ScrubResult, type StageRow, type IsoModel, type IsoKind } from '@/lib/hydrocore/sx'
import { Num, Big, Pick, card, fmt, IsoIn, EXAMPLE_ISO } from './Tools'
import ScrubSection from './ScrubSection'

/** Example strip isotherm (copper, high-acid spent electrolyte). Replace with your own strip test data. */
const EXAMPLE_STRIP: IsoPoint[] = [
  { aq: 30, org: 0.4 }, { aq: 35, org: 0.6 }, { aq: 40, org: 0.9 }, { aq: 45, org: 1.3 }, { aq: 50, org: 1.9 }, { aq: 55, org: 2.7 },
]

type Case = {
  project: string; caseName: string; author: string; metal: string; extractant: string; notes: string
  iso: IsoPoint[]; feed: number; raff: number; oa: number; barren: number; eff: number; flow: number; avail: number
  strip: boolean; stripIso: IsoPoint[]; spent: number; advance: number; soa: number; seff: number
  isoModel: IsoModel; stripModel: IsoModel
  scrub: ScrubCase
}
const DEFAULT: Case = {
  project: '', caseName: 'Base case', author: '', metal: 'Cu', extractant: 'Aldoxime / ketoxime, 20% v/v (example)', notes: '',
  iso: EXAMPLE_ISO, feed: 3, raff: 0.3, oa: 0.4, barren: 1.0, eff: 90, flow: 500, avail: 95,
  strip: true, stripIso: EXAMPLE_STRIP, spent: 35, advance: 50, soa: 2.2, seff: 90,
  isoModel: DEFAULT_MODEL, stripModel: { ...DEFAULT_MODEL, qmax: 6, K: 0.02, Kf: 0.002, n: 0.5, D: 0.04 },
  scrub: DEFAULT_SCRUB,
}
const MODEL_OPTS: [IsoKind, string][] = [['points', 'Test points'], ['langmuir', 'Langmuir'], ['freundlich', 'Freundlich'], ['linear', 'Linear D']]
const MODEL_EQ: Record<IsoKind, string> = { points: '', langmuir: 'org = qmax·K·aq / (1 + K·aq)', freundlich: 'org = Kf · aq^(1/n)', linear: 'org = D · aq' }
const modelText = (m: IsoModel, pts: IsoPoint[]) => m.kind === 'points' ? 'Test points, linear interpolation' : m.kind === 'langmuir' ? `Langmuir: qmax = ${+m.qmax.toPrecision(4)} g/L, K = ${+m.K.toPrecision(4)} L/g (R² ${r2(pts, m).toFixed(3)})` : m.kind === 'freundlich' ? `Freundlich: Kf = ${+m.Kf.toPrecision(4)}, n = ${+m.n.toPrecision(4)} (R² ${r2(pts, m).toFixed(3)})` : `Linear: D = ${+m.D.toPrecision(4)} (R² ${r2(pts, m).toFixed(3)})`
const METAL_OPTS: [string, string][] = [['Cu', 'Copper'], ['Zn', 'Zinc'], ['Ni', 'Nickel'], ['Co', 'Cobalt'], ['U', 'Uranium'], ['REE', 'Rare earths'], ['Other', 'Other']]

/* ---------------- charts ---------------- */

type Theme = 'screen' | 'print'
const TH = {
  screen: { grid: '#1f2b45', axis: '#475569', tick: '#94a3b8', label: '#cbd5e1', step: '#ffffff', iso: '#93D419', op: '#38bdf8', bg: 'none', dot: '#0b1220' },
  print: { grid: '#e5e7eb', axis: '#6b7280', tick: '#4b5563', label: '#111827', step: '#111827', iso: '#4d7c0f', op: '#0369a1', bg: '#ffffff', dot: '#ffffff' },
}
const niceStep = (max: number) => { const raw = max / 6; const p = Math.pow(10, Math.floor(Math.log10(raw))); const m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p }
const ticksFrom = (min: number, max: number) => { const s = niceStep(max - min); const out: number[] = []; for (let v = Math.ceil(min / s) * s; v <= max + 1e-9; v += s) out.push(+v.toFixed(6)); return out }

function McCabe({ title, iso, dots, op, path, xMin = 0, xMax, yMax, theme, labelSide = 'left' }: {
  title: string; iso: IsoPoint[]; dots: IsoPoint[]; op: [IsoPoint, IsoPoint]; path: IsoPoint[]; xMin?: number; xMax: number; yMax: number; theme: Theme; labelSide?: 'left' | 'inside'
}) {
  const c = TH[theme]
  const W = 620, H = 380, L = 56, B = 44, T = 16, R = 16
  const sx = (v: number) => L + ((v - xMin) / (xMax - xMin)) * (W - L - R)
  const sy = (v: number) => H - B - (v / yMax) * (H - B - T)
  const isoPath = Array.from({ length: 100 }, (_, i) => { const a = xMin + ((xMax - xMin) * i) / 99; return `${i ? 'L' : 'M'}${sx(a).toFixed(1)} ${sy(Math.min(isoOrg(iso, a), yMax)).toFixed(1)}` }).join('')
  const stepPath = path.map((p, i) => `${i ? 'L' : 'M'}${sx(p.aq).toFixed(1)} ${sy(p.org).toFixed(1)}`).join('')
  // stage numbers at the corners that touch the (pseudo) equilibrium line: every second point from index 1
  const corners = path.filter((_, i) => i % 2 === 1)
  const fmtT = (v: number) => (Math.abs(v) >= 10 ? String(Math.round(v)) : String(+v.toFixed(2)))
  return (
    <svg role="img" aria-label={title} viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto max-h-[62vh] w-full" xmlns="http://www.w3.org/2000/svg" style={{ background: c.bg }}>
      {ticksFrom(0, yMax).map((v) => <g key={`y${v}`}><line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke={c.grid} /><text x={L - 8} y={sy(v) + 4} textAnchor="end" fontSize="11" fill={c.tick} fontFamily="ui-monospace, Menlo, monospace">{fmtT(v)}</text></g>)}
      {ticksFrom(xMin, xMax).map((v) => <text key={`x${v}`} x={sx(v)} y={H - B + 18} textAnchor="middle" fontSize="11" fill={c.tick} fontFamily="ui-monospace, Menlo, monospace">{fmtT(v)}</text>)}
      <path d={`M${L} ${T}V${H - B}H${W - R}`} stroke={c.axis} fill="none" />
      <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" fontSize="12" fill={c.label} fontFamily="Inter, Arial, sans-serif">Aqueous, g/L</text>
      <text x={14} y={(T + H - B) / 2} textAnchor="middle" fontSize="12" fill={c.label} fontFamily="Inter, Arial, sans-serif" transform={`rotate(-90 14 ${(T + H - B) / 2})`}>Organic, g/L</text>
      <path d={isoPath} stroke={c.iso} strokeWidth="2.5" fill="none" />
      {dots.filter((p) => p.aq >= xMin && p.aq <= xMax).map((p, i) => <circle key={i} cx={sx(p.aq)} cy={sy(p.org)} r="3.5" fill={c.dot} stroke={c.iso} strokeWidth="2" />)}
      <line x1={sx(op[0].aq)} y1={sy(op[0].org)} x2={sx(op[1].aq)} y2={sy(op[1].org)} stroke={c.op} strokeWidth="2.5" />
      {stepPath && <path d={stepPath} stroke={c.step} strokeWidth="1.5" fill="none" />}
      {corners.map((p, i) => <text key={i} x={sx(p.aq) + (labelSide === 'left' ? -6 : 5)} y={sy(p.org) + (labelSide === 'left' ? -6 : 13)} textAnchor={labelSide === 'left' ? 'end' : 'start'} fontSize="11" fontWeight="700" fill={c.step} fontFamily="ui-monospace, Menlo, monospace">{i + 1}</text>)}
      <g fontSize="11" fill={c.label} fontFamily="Inter, Arial, sans-serif">
        <line x1={W - 210} x2={W - 192} y1={T + 12} y2={T + 12} stroke={c.iso} strokeWidth="2.5" /><text x={W - 186} y={T + 16}>Isotherm</text>{dots.length > 0 && <><circle cx={W - 286} cy={T + 12} r="3.5" fill={c.dot} stroke={c.iso} strokeWidth="2" /><text x={W - 278} y={T + 16}>Test data</text></>}
        <line x1={W - 120} x2={W - 102} y1={T + 12} y2={T + 12} stroke={c.op} strokeWidth="2.5" /><text x={W - 96} y={T + 16}>Operating line</text>
      </g>
    </svg>
  )
}

function Sweep({ data, oa, oaMin, theme }: { data: { oa: number; stages: number }[]; oa: number; oaMin: number; theme: Theme }) {
  const c = TH[theme]
  const W = 620, H = 240, L = 56, B = 40, T = 14, R = 16
  if (data.length < 2) return null
  const xMax = data[data.length - 1].oa, xMin = 0
  const yMax = Math.min(Math.max(...data.map((d) => d.stages)) * 1.1, 20)
  const sx = (v: number) => L + ((v - xMin) / (xMax - xMin)) * (W - L - R)
  const sy = (v: number) => H - B - (Math.min(v, yMax) / yMax) * (H - B - T)
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${sx(d.oa).toFixed(1)} ${sy(d.stages).toFixed(1)}`).join('')
  const fmtT = (v: number) => String(+v.toFixed(2))
  return (
    <svg role="img" aria-label="Extraction stages against O/A" viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto max-h-[40vh] w-full" xmlns="http://www.w3.org/2000/svg" style={{ background: c.bg }}>
      {ticksFrom(0, yMax).map((v) => <g key={`y${v}`}><line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke={c.grid} /><text x={L - 8} y={sy(v) + 4} textAnchor="end" fontSize="11" fill={c.tick} fontFamily="ui-monospace, Menlo, monospace">{fmtT(v)}</text></g>)}
      {ticksFrom(0, xMax).map((v) => <text key={`x${v}`} x={sx(v)} y={H - B + 18} textAnchor="middle" fontSize="11" fill={c.tick} fontFamily="ui-monospace, Menlo, monospace">{fmtT(v)}</text>)}
      <path d={`M${L} ${T}V${H - B}H${W - R}`} stroke={c.axis} fill="none" />
      <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" fontSize="12" fill={c.label} fontFamily="Inter, Arial, sans-serif">O/A ratio</text>
      <text x={14} y={(T + H - B) / 2} textAnchor="middle" fontSize="12" fill={c.label} fontFamily="Inter, Arial, sans-serif" transform={`rotate(-90 14 ${(T + H - B) / 2})`}>Stages</text>
      <line x1={sx(oaMin)} x2={sx(oaMin)} y1={T} y2={H - B} stroke={c.axis} strokeDasharray="4 4" />
      <text x={sx(oaMin) + 4} y={T + 10} fontSize="10" fill={c.tick} fontFamily="Inter, Arial, sans-serif">O/A min {fmtT(oaMin)}</text>
      <path d={line} stroke={c.op} strokeWidth="2.5" fill="none" />
      {oa <= xMax && <circle cx={sx(oa)} cy={sy(data.reduce((a, d) => (Math.abs(d.oa - oa) < Math.abs(a.oa - oa) ? d : a)).stages)} r="5" fill={c.iso} stroke={c.bg === 'none' ? '#0b1220' : '#fff'} strokeWidth="2" />}
    </svg>
  )
}

/* ---------------- tool ---------------- */

export default function SxTool() {
  // Project, case and author come from the details of the saved calculation
  const calc = useCalc()
  const [inputs, setK] = useSaved<Case>('case', DEFAULT)
  const k = useMemo<Case>(() => (calc ? { ...inputs, project: calc.info.project, caseName: calc.name, author: calc.info.preparedBy } : inputs), [inputs, calc])
  const set = <K extends keyof Case>(key: K, v: Case[K]) => setK((c) => ({ ...c, [key]: v }))

  const eff = k.eff / 100
  // The scrub liquor can return to extraction, so the feed that extraction sees comes from the scrub balance
  const circuit = useMemo(() => ({ flow: k.flow, feed: k.feed, raff: k.raff, oa: k.oa, barren: k.barren }), [k.flow, k.feed, k.raff, k.oa, k.barren])
  const scrub = useMemo(() => scrubCircuit({ ...circuit, s: k.scrub }), [circuit, k.scrub])
  const feedAq = scrub.feedAq, toStrip = scrub.metalOrg
  const isoUse = useMemo(() => effectiveIso(k.iso, k.isoModel, Math.max(k.feed, feedAq)), [k.iso, k.isoModel, k.feed, feedAq])
  const stripUse = useMemo(() => effectiveIso(k.stripIso, k.stripModel, k.advance), [k.stripIso, k.stripModel, k.advance])
  const ideal = useMemo(() => extractionStages({ pts: isoUse, feedAq, raffAq: k.raff, oa: k.oa, barrenOrg: k.barren, eff: 1 }), [isoUse, feedAq, k.raff, k.oa, k.barren])
  const ext = useMemo(() => extractionStages({ pts: isoUse, feedAq, raffAq: k.raff, oa: k.oa, barrenOrg: k.barren, eff }), [isoUse, feedAq, k.raff, k.oa, k.barren, eff])
  const oaMin = useMemo(() => minOA({ pts: isoUse, feedAq, raffAq: k.raff, barrenOrg: k.barren }), [isoUse, feedAq, k.raff, k.barren])
  const sweep = useMemo(() => oaSweep({ pts: isoUse, feedAq, raffAq: k.raff, oa: k.oa, barrenOrg: k.barren, eff }, oaMin), [isoUse, feedAq, k.raff, k.oa, k.barren, eff, oaMin])
  const stripIdeal = useMemo(() => stripStages({ pts: stripUse, loadedOrg: toStrip, spentAq: k.spent, advanceAq: k.advance, oa: k.soa, eff: 1 }), [stripUse, toStrip, k.spent, k.advance, k.soa])
  const strip = useMemo(() => stripStages({ pts: stripUse, loadedOrg: toStrip, spentAq: k.spent, advanceAq: k.advance, oa: k.soa, eff: k.seff / 100 }), [stripUse, toStrip, k.spent, k.advance, k.soa, k.seff])

  const isoE = useMemo(() => [...isoUse].sort((a, b) => a.aq - b.aq), [isoUse])
  const dotsE = useMemo(() => [...k.iso].sort((a, b) => a.aq - b.aq), [k.iso])
  const dotsS = useMemo(() => [...k.stripIso].sort((a, b) => a.aq - b.aq), [k.stripIso])
  const isoS = useMemo(() => [...stripUse].sort((a, b) => a.aq - b.aq), [stripUse])
  const maxLoad = isoOrg(isoE, feedAq)
  const orgFlow = scrub.orgFlow
  const scrubOn = k.scrub.mode !== 'off' && !scrub.errors.length
  // Net of any metal brought in with the scrub liquor
  const metalTd = scrubOn ? ((orgFlow * (toStrip - k.barren) - scrub.liquorFlow * (k.scrub.mode === 'scrub' ? k.scrub.metalIn : 0)) * 24) / 1000 : (k.flow * (k.feed - k.raff) * 24) / 1000
  const recovery = k.flow * k.feed > 0 ? (metalTd * 1000) / 24 / (k.flow * k.feed) * 100 : NaN
  const metalTy = metalTd * 365 * (k.avail / 100)
  const elFlow = k.soa > 0 ? orgFlow / k.soa : NaN
  const barrenMismatch = k.strip && strip.ok && strip.stripped > k.barren + 0.02

  // chart extents
  const exMax = Math.max(k.feed, feedAq, ...dotsE.map((p) => p.aq)) * 1.05
  const eyMax = Math.max(ext.loaded, isoOrg(isoE, exMax), ...dotsE.map((p) => p.org)) * 1.1
  const sxMin = Math.max(0, Math.min(k.spent, ...dotsS.map((p) => p.aq)) * 0.9)
  const sxMax = Math.max(k.advance, ...dotsS.map((p) => p.aq)) * 1.04
  const syMax = Math.max(toStrip, ...dotsS.map((p) => p.org)) * 1.12

  const extChart = (theme: Theme) => <McCabe title="Extraction McCabe-Thiele diagram" theme={theme} iso={isoE} dots={dotsE} op={[{ aq: k.raff, org: k.barren }, { aq: feedAq, org: ext.loaded }]} path={ext.path} xMax={exMax} yMax={eyMax} labelSide="inside" />
  const stripChart = (theme: Theme) => <McCabe title="Stripping McCabe-Thiele diagram" theme={theme} iso={isoS} dots={dotsS} op={[{ aq: k.spent, org: strip.stripped }, { aq: k.advance, org: toStrip }]} path={strip.path} xMin={sxMin} xMax={sxMax} yMax={syMax} labelSide="left" />
  const sweepChart = (theme: Theme) => <Sweep data={sweep} oa={k.oa} oaMin={oaMin} theme={theme} />

  // hidden print-theme charts, serialised into the report
  const printRef = useRef<HTMLDivElement>(null)
  const report = () => buildReport({ k, ext, ideal, strip, stripIdeal, oaMin, maxLoad, orgFlow, metalTd, metalTy, elFlow, barrenMismatch, scrub, scrubOn, recovery, svgs: Array.from(printRef.current?.querySelectorAll('svg') ?? []).map((s) => s.outerHTML) })
  const openReport = () => {
    const url = URL.createObjectURL(new Blob([report()], { type: 'text/html' }))
    const w = window.open(url, '_blank')
    if (!w) download(`${fileBase(k)}.html`, report(), 'text/html')
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <div className="flex flex-col gap-5">
      {/* report bar */}
      <section className={`${card} flex flex-wrap items-center gap-3`}>
        <div className="mr-auto min-w-0">
          <h2 className="text-sm font-bold">Report</h2>
          <p className="mt-1 text-xs text-slate-400">Project, name and author are taken from the details above.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openReport} className="h-10 rounded-lg bg-[#93D419] px-4 text-sm font-bold text-[#0b1220] hover:brightness-110">Report (print / PDF)</button>
          <button type="button" onClick={() => download(`${fileBase(k)}.html`, report(), 'text/html')} className="h-10 rounded-lg border border-[#1f2b45] px-3 text-sm font-semibold text-slate-200 hover:bg-white/5">HTML</button>
          <button type="button" onClick={() => download(`${fileBase(k)}.csv`, buildCsv(k, ext, strip, scrubOn ? scrub : null), 'text/csv')} className="h-10 rounded-lg border border-[#1f2b45] px-3 text-sm font-semibold text-slate-200 hover:bg-white/5">CSV</button>
          <button type="button" onClick={() => setK(DEFAULT)} title="Reset all inputs to the example" className="h-10 rounded-lg px-2 text-xs text-slate-500 hover:text-white">Reset</button>
        </div>
      </section>

      {/* ---------- extraction ---------- */}
      <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <div className="flex flex-col gap-5">
          <section className={`${card} flex flex-col gap-4`}>
            <h2 className="text-sm font-bold">Extraction · operating conditions</h2>
            <div className="grid grid-cols-2 gap-3">
              <Pick label="Metal" value={k.metal} onChange={(v) => set('metal', v)} options={METAL_OPTS} />
              <Num label="PLS flow" unit="m³/h" value={k.flow} onChange={(v) => set('flow', v)} />
              <Num label="PLS, metal" unit="g/L" value={k.feed} onChange={(v) => set('feed', v)} />
              <Num label="Target raffinate" unit="g/L" value={k.raff} onChange={(v) => set('raff', v)} />
              <Num label="O/A ratio" value={k.oa} onChange={(v) => set('oa', v)} />
              <Num label="Barren organic" unit="g/L" value={k.barren} onChange={(v) => set('barren', v)} />
              <Num label="Stage efficiency" unit="%" value={k.eff} onChange={(v) => set('eff', v)} min={1} max={100} />
              <Num label="Availability" unit="%" value={k.avail} onChange={(v) => set('avail', v)} min={1} max={100} />
            </div>
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">Extractant / diluent<input value={k.extractant} onChange={(e) => set('extractant', e.target.value)} className="h-10 rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm font-normal text-white focus:border-[#93D419] focus:outline-none" /></label>
          </section>
          <IsoTable title="Extraction isotherm" pts={k.iso} onChange={(v) => set('iso', v)} onReset={() => set('iso', EXAMPLE_ISO)} model={k.isoModel} onModel={(m) => set('isoModel', m)} hint="Example points. Paste your own shake-out test results at several O/A ratios." />
        </div>
        <div className="flex flex-col gap-5 min-[1800px]:grid min-[1800px]:grid-cols-2 min-[1800px]:items-start">
          <div className="contents min-[1800px]:flex min-[1800px]:flex-col min-[1800px]:gap-5">
          <section className={`${card} order-1`}>
            <h2 className="mb-2 text-sm font-bold">Extraction · McCabe-Thiele</h2>
            {extChart('screen')}
            <p className="mt-1 text-[11px] text-slate-500">Steps drawn at {k.eff}% stage efficiency{k.eff < 100 ? ' (pseudo-equilibrium): each step stops short of the isotherm' : ''}. Stage 1 is the PLS / loaded-organic end.</p>
          </section>
          {sweep.length > 1 && (
            <section className={`${card} order-3`}>
              <h2 className="mb-2 text-sm font-bold">Stages against O/A</h2>
              {sweepChart('screen')}
              <p className="mt-1 text-[11px] text-slate-500">Stages at {k.eff}% efficiency for the same PLS, raffinate and barren organic. The dot is your current O/A.</p>
            </section>
          )}
          </div>
          <div className="contents min-[1800px]:flex min-[1800px]:flex-col min-[1800px]:gap-5">
          <section className={`${card} order-2`}>
            {ext.ok ? (
              <div className="grid gap-3 sm:grid-cols-4">
                <Big label="Theoretical stages" value={ideal.ok ? fmt(ideal.stages, 2) : '—'} />
                <Big label={`Stages at ${k.eff}% eff.`} value={fmt(ext.stages, 2)} />
                <Big label="Stages to install" value={String(ext.wholeStages)} accent />
                <Big label={scrubOn ? 'Overall recovery' : 'Extraction'} value={fmt(scrubOn ? recovery : ext.extractionPct, 1)} unit="%" />
                <Big label="Loaded organic" value={fmt(ext.loaded, 2)} unit="g/L" />
                <Big label="Net transfer" value={fmt(ext.loaded - k.barren, 2)} unit="g/L" />
                <Big label="Min O/A (pinch)" value={fmt(oaMin, 3)} />
                <Big label="O/A ÷ O/A min" value={fmt(k.oa / oaMin, 2)} />
                <Big label="Approach to max load" value={fmt((ext.loaded / maxLoad) * 100, 0)} unit="%" />
                <Big label="Organic flow" value={fmt(orgFlow, 0)} unit="m³/h" />
                <Big label="Metal recovered" value={fmt(metalTd, 1)} unit="t/d" />
                <Big label="Per year" value={fmt(metalTy, 0)} unit="t/y" />
              </div>
            ) : (
              <ul className="list-disc space-y-1 pl-5 text-sm text-amber-200">{ext.errors.map((e) => <li key={e}>{e}</li>)}</ul>
            )}
            {ext.warnings.map((w) => <p key={w} className="mt-2 text-xs text-amber-200/80">⚠ {w}</p>)}
            {ext.ok && k.oa / oaMin < 1.15 && <p className="mt-2 text-xs text-amber-200/80">⚠ O/A is within 15% of the minimum. The stage count is very sensitive to isotherm error here; most designs run 1.2–2 × O/A min.</p>}
          </section>
          {ext.rows.length > 0 && <div className="order-4"><StageTable title="Extraction stage balance" rows={ext.rows} /></div>}
          </div>
        </div>
      </div>

      {/* ---------- scrub / wash ---------- */}
      <ScrubSection s={k.scrub} onChange={(v) => set('scrub', v)} r={scrub} circuit={circuit} metal={k.metal === 'Other' ? 'Metal' : k.metal} extOk={ext.ok} />

      {/* ---------- stripping ---------- */}
      <section className={`${card} flex items-center gap-3`}>
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={k.strip} onChange={(e) => set('strip', e.target.checked)} className="h-4 w-4 accent-[#93D419]" />
          Include stripping
        </label>
        <span className="text-xs text-slate-500">Strips the loaded organic from extraction into the electrolyte, and checks the stripped organic against the barren organic you assumed.</span>
      </section>
      {k.strip && (
        <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
          <div className="flex flex-col gap-5">
            <section className={`${card} flex flex-col gap-4`}>
              <h2 className="text-sm font-bold">Stripping · operating conditions</h2>
              <div className="grid grid-cols-2 gap-3">
                <Num label="Spent electrolyte" unit="g/L" value={k.spent} onChange={(v) => set('spent', v)} />
                <Num label="Advance electrolyte" unit="g/L" value={k.advance} onChange={(v) => set('advance', v)} />
                <Num label="Strip O/A" value={k.soa} onChange={(v) => set('soa', v)} />
                <Num label="Stage efficiency" unit="%" value={k.seff} onChange={(v) => set('seff', v)} min={1} max={100} />
              </div>
              <p className="text-xs text-slate-500">Loaded organic comes from {scrubOn ? (k.scrub.mode === 'scrub' ? 'scrubbing' : 'washing') : 'extraction'}: <b className="font-mono text-slate-300">{fmt(toStrip, 2)} g/L</b>.</p>
            </section>
            <IsoTable title="Strip isotherm" pts={k.stripIso} onChange={(v) => set('stripIso', v)} onReset={() => set('stripIso', EXAMPLE_STRIP)} model={k.stripModel} onModel={(m) => set('stripModel', m)} hint="Example points (organic left in equilibrium with each electrolyte grade). Use your strip tests at the plant's acid level." />
          </div>
          <div className="flex flex-col gap-5 min-[1800px]:grid min-[1800px]:grid-cols-2 min-[1800px]:items-start">
            <div className="contents min-[1800px]:flex min-[1800px]:flex-col min-[1800px]:gap-5">
            <section className={card}>
              <h2 className="mb-2 text-sm font-bold">Stripping · McCabe-Thiele</h2>
              {stripChart('screen')}
              <p className="mt-1 text-[11px] text-slate-500">Stage 1 is the loaded-organic / advance-electrolyte end. Operating line: organic = stripped + (aqueous − spent) / (strip O/A).</p>
            </section>
            </div>
            <div className="contents min-[1800px]:flex min-[1800px]:flex-col min-[1800px]:gap-5">
            <section className={card}>
              {strip.ok ? (
                <div className="grid gap-3 sm:grid-cols-4">
                  <Big label="Theoretical stages" value={stripIdeal.ok ? fmt(stripIdeal.stages, 2) : '—'} />
                  <Big label={`Stages at ${k.seff}% eff.`} value={fmt(strip.stages, 2)} />
                  <Big label="Stages to install" value={String(strip.wholeStages)} accent />
                  <Big label="Stripping" value={fmt(strip.stripPct, 1)} unit="%" />
                  <Big label="Stripped organic" value={fmt(strip.stripped, 2)} unit="g/L" />
                  <Big label="Electrolyte flow" value={fmt(elFlow, 0)} unit="m³/h" />
                  <Big label="Metal to tankhouse" value={fmt((elFlow * (k.advance - k.spent) * 24) / 1000, 1)} unit="t/d" />
                  <Big label="Total SX stages" value={ext.ok ? String(ext.wholeStages + strip.wholeStages + (scrubOn ? k.scrub.stages : 0)) : '—'} />
                </div>
              ) : (
                <ul className="list-disc space-y-1 pl-5 text-sm text-amber-200">{strip.errors.map((e) => <li key={e}>{e}</li>)}</ul>
              )}
              {strip.warnings.map((w) => <p key={w} className="mt-2 text-xs text-amber-200/80">⚠ {w}</p>)}
              {barrenMismatch && (
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-amber-400/30 bg-amber-400/5 p-3 text-xs text-amber-100">
                  <span>⚠ Stripping leaves {fmt(strip.stripped, 2)} g/L on the organic, but extraction assumes a barren organic of {fmt(k.barren, 2)} g/L. The circuit does not close.</span>
                  <button type="button" onClick={() => set('barren', +strip.stripped.toFixed(2))} className="rounded-md bg-amber-300 px-2.5 py-1 font-bold text-[#0b1220]">Use {fmt(strip.stripped, 2)} as barren</button>
                </div>
              )}
            </section>
            {strip.rows.length > 0 && <StageTable title="Stripping stage balance" rows={strip.rows} />}
            </div>
          </div>
        </div>
      )}

      <section className={card}>
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">Notes for the report<textarea value={k.notes} onChange={(e) => set('notes', e.target.value)} rows={3} placeholder="Test conditions, assumptions, next steps…" className="rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 py-2 text-sm font-normal text-white focus:border-[#93D419] focus:outline-none" /></label>
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          Method: graphical McCabe-Thiele for counter-current mixer-settlers, with linear interpolation between isotherm points. Stage efficiency is applied as a Murphree efficiency on the phase being stripped of metal (aqueous in extraction, organic in stripping). Results are screening estimates for sizing and test planning; confirm with continuous pilot runs. Inputs are saved to your account.
        </p>
      </section>

      {/* print-theme charts for the report (not shown) */}
      <div ref={printRef} aria-hidden="true" className="hidden">
        {extChart('print')}
        {sweepChart('print')}
        {k.strip && stripChart('print')}
      </div>
    </div>
  )
}

function IsoTable({ title, pts, onChange, onReset, hint, model, onModel }: { title: string; pts: IsoPoint[]; onChange: (v: IsoPoint[]) => void; onReset: () => void; hint: string; model: IsoModel; onModel: (m: IsoModel) => void }) {
  const [fitMsg, setFitMsg] = useState('')
  const fit = (kind: Exclude<IsoKind, 'points'>) => { const m = fitModel(pts, kind, model); if (m) { onModel(m); setFitMsg('') } else setFitMsg('These points do not support this model (check that organic rises with aqueous).') }
  const R2 = model.kind === 'points' ? NaN : r2(pts, model)
  const sorted = [...pts].sort((a, b) => a.aq - b.aq)
  const paste = (text: string) => {
    const rows = text.trim().split(/\r?\n/).map((l) => l.split(/[\t;, ]+/).map((x) => Number(x.replace(',', '.')))).filter((r) => r.length >= 2 && isFinite(r[0]) && isFinite(r[1]))
    if (rows.length >= 2) onChange(rows.map(([aq, org]) => ({ aq, org })))
  }
  return (
    <section className={card}>
      <div className="mb-3 flex items-center">
        <h2 className="text-sm font-bold">{title}</h2>
        <button type="button" onClick={onReset} className="ml-auto text-xs text-slate-400 hover:text-white">Reset example</button>
      </div>
      <table className="w-full text-xs">
        <thead><tr className="text-slate-500"><th className="pb-1 text-left font-semibold">#</th><th className="pb-1 text-right font-semibold">Aqueous g/L</th><th className="pb-1 text-right font-semibold">Organic g/L</th><th /></tr></thead>
        <tbody>
          {pts.map((p, i) => (
            <tr key={i}>
              <td className="py-1 text-slate-500">{i + 1}</td>
              <td className="py-1 pl-2"><IsoIn value={p.aq} onChange={(v) => onChange(pts.map((q, j) => (j === i ? { ...q, aq: v } : q)))} label={`${title} point ${i + 1} aqueous`} /></td>
              <td className="py-1 pl-2"><IsoIn value={p.org} onChange={(v) => onChange(pts.map((q, j) => (j === i ? { ...q, org: v } : q)))} label={`${title} point ${i + 1} organic`} /></td>
              <td className="py-1 pl-1 text-right"><button type="button" aria-label={`Remove point ${i + 1}`} onClick={() => onChange(pts.filter((_, j) => j !== i))} className="px-1 text-slate-500 hover:text-red-300">×</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" onClick={() => onChange([...pts, { aq: +((sorted[sorted.length - 1]?.aq ?? 0) * 1.2 + 0.5).toFixed(2), org: sorted[sorted.length - 1]?.org ?? 0 }])} className="mt-3 h-9 w-full rounded-md border border-[#1f2b45] text-sm font-semibold text-[#38bdf8] hover:bg-white/5">+ Add point</button>
      <textarea rows={2} onPaste={(e) => { e.preventDefault(); paste(e.clipboardData.getData('text')) }} placeholder="Or paste two columns from Excel (aqueous, organic)" className="mt-2 w-full rounded-md border border-dashed border-[#1f2b45] bg-transparent px-2 py-1.5 text-xs text-slate-300 placeholder:text-slate-600 focus:border-[#93D419] focus:outline-none" />
      <p className="mt-2 text-xs text-slate-500">{hint}</p>
      <div className="mt-4 border-t border-[#1f2b45] pt-4">
        <div className="mb-2 text-xs font-semibold text-slate-300">Draw the isotherm from</div>
        <div role="radiogroup" aria-label={`${title} model`} className="grid grid-cols-4 gap-1">
          {MODEL_OPTS.map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={model.kind === v}
              onClick={() => { if (v === 'points') onModel({ ...model, kind: 'points' }); else { const m = fitModel(pts, v, model); onModel(m ?? { ...model, kind: v }); setFitMsg(m ? '' : 'These points do not support this model; enter the parameters by hand.') } }}
              className={`h-8 rounded-md text-[11px] font-semibold ${model.kind === v ? 'bg-[#93D419] text-[#0b1220]' : 'border border-[#1f2b45] text-slate-400 hover:text-white'}`}>{l}</button>
          ))}
        </div>
        {model.kind !== 'points' && (
          <div className="mt-3 space-y-2">
            <p className="font-mono text-[11px] text-slate-400">{MODEL_EQ[model.kind]}</p>
            <div className="grid grid-cols-2 gap-2">
              {model.kind === 'langmuir' && <><Num label="qmax" unit="g/L" value={+model.qmax.toPrecision(4)} onChange={(v) => onModel({ ...model, qmax: v })} /><Num label="K" unit="L/g" value={+model.K.toPrecision(4)} onChange={(v) => onModel({ ...model, K: v })} /></>}
              {model.kind === 'freundlich' && <><Num label="Kf" value={+model.Kf.toPrecision(4)} onChange={(v) => onModel({ ...model, Kf: v })} /><Num label="n" value={+model.n.toPrecision(4)} onChange={(v) => onModel({ ...model, n: v })} /></>}
              {model.kind === 'linear' && <Num label="D (org/aq)" value={+model.D.toPrecision(4)} onChange={(v) => onModel({ ...model, D: v })} />}
            </div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => fit(model.kind as Exclude<IsoKind, 'points'>)} className="h-8 rounded-md border border-[#1f2b45] px-3 text-xs font-semibold text-[#38bdf8] hover:bg-white/5">Fit to test points</button>
              <span className="text-[11px] text-slate-400">R² = <b className="font-mono text-slate-200">{isFinite(R2) ? R2.toFixed(3) : '—'}</b></span>
            </div>
            {fitMsg && <p className="text-[11px] text-amber-200">{fitMsg}</p>}
            <p className="text-[11px] text-slate-500">The model curve is used for staging; the test points stay on the chart for comparison.</p>
          </div>
        )}
      </div>
    </section>

  )
}

function StageTable({ title, rows }: { title: string; rows: StageRow[] }) {
  return (
    <section className={card}>
      <h2 className="mb-2 text-sm font-bold">{title}</h2>
      <div className="overflow-x-auto">
        <table className="w-full font-mono text-xs">
          <thead><tr className="text-left font-sans text-slate-500"><th className="py-1 pr-3 font-semibold">Stage</th><th className="py-1 pr-3 text-right font-semibold">Aq in</th><th className="py-1 pr-3 text-right font-semibold">Aq out</th><th className="py-1 pr-3 text-right font-semibold">Org in</th><th className="py-1 text-right font-semibold">Org out</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.n} className="border-t border-[#1f2b45] text-slate-200"><td className="py-1 pr-3">{r.n}</td><td className="py-1 pr-3 text-right">{fmt(r.aqIn, 3)}</td><td className="py-1 pr-3 text-right">{fmt(r.aqOut, 3)}</td><td className="py-1 pr-3 text-right">{fmt(r.orgIn, 3)}</td><td className="py-1 text-right">{fmt(r.orgOut, 3)}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">g/L. Flows run counter-current: aqueous from stage 1 to the last stage, organic the other way.</p>
    </section>
  )
}

/* ---------------- report & export ---------------- */

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const fileBase = (k: Case) => `SX-staging_${(k.project || 'HydroCore').replace(/[^\w-]+/g, '-')}_${(k.caseName || 'case').replace(/[^\w-]+/g, '-')}`.slice(0, 80)
function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function buildCsv(k: Case, ext: ReturnType<typeof extractionStages>, strip: ReturnType<typeof stripStages>, scrub: ScrubResult | null) {
  const L: (string | number)[][] = [['HydroCore SX staging', k.project, k.caseName], [], ['Extraction stage', 'Aq in g/L', 'Aq out g/L', 'Org in g/L', 'Org out g/L']]
  ext.rows.forEach((r) => L.push([r.n, r.aqIn, r.aqOut, r.orgIn, r.orgOut]))
  if (scrub) {
    L.push([], [k.scrub.mode === 'scrub' ? 'Scrub' : 'Wash', 'Stages', 'O/A', 'Liquor m3/h', 'Pay metal to strip g/L'], ['', k.scrub.stages, k.scrub.oa, scrub.liquorFlow, scrub.metalOrg])
    L.push(['Impurity', 'Before mg/L org', 'After mg/L org', 'Removed %', 'To strip kg/d'])
    scrub.rows.forEach((r) => L.push([r.name, r.before * 1000, r.after * 1000, isFinite(r.removal) ? r.removal : '', r.toStripKgd]))
  }
  if (k.strip) { L.push([], ['Strip stage', 'Aq in g/L', 'Aq out g/L', 'Org in g/L', 'Org out g/L']); strip.rows.forEach((r) => L.push([r.n, r.aqIn, r.aqOut, r.orgIn, r.orgOut])) }
  L.push([], ['Extraction isotherm aq g/L', 'org g/L']); k.iso.forEach((p) => L.push([p.aq, p.org]))
  if (k.strip) { L.push([], ['Strip isotherm aq g/L', 'org g/L']); k.stripIso.forEach((p) => L.push([p.aq, p.org])) }
  return L.map((r) => r.map((v) => (typeof v === 'number' ? +v.toFixed(5) : `"${String(v).replace(/"/g, '""')}"`)).join(',')).join('\n')
}

function buildReport(o: {
  k: Case; ext: ReturnType<typeof extractionStages>; ideal: ReturnType<typeof extractionStages>; strip: ReturnType<typeof stripStages>; stripIdeal: ReturnType<typeof stripStages>
  oaMin: number; maxLoad: number; orgFlow: number; metalTd: number; metalTy: number; elFlow: number; barrenMismatch: boolean; scrub: ScrubResult; scrubOn: boolean; recovery: number; svgs: string[]
}) {
  const { k, ext, ideal, strip, stripIdeal, scrub, scrubOn } = o
  const sName = k.scrub.mode === 'scrub' ? 'Scrub' : 'Wash'
  const recycle = k.scrub.to === 'pls'
  const f = (v: number, d = 2) => esc(fmt(v, d))
  const date = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  const metalName = METAL_OPTS.find((m) => m[0] === k.metal)?.[1] ?? k.metal
  const kv = (rows: [string, string][]) => `<table class="kv">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${b}</td></tr>`).join('')}</table>`
  const stageTable = (rows: StageRow[]) => `<table class="grid"><thead><tr><th>Stage</th><th>Aq in</th><th>Aq out</th><th>Org in</th><th>Org out</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.n}</td><td>${f(r.aqIn, 3)}</td><td>${f(r.aqOut, 3)}</td><td>${f(r.orgIn, 3)}</td><td>${f(r.orgOut, 3)}</td></tr>`).join('')}</tbody></table>`
  const isoTable = (pts: IsoPoint[]) => `<table class="grid"><thead><tr><th>#</th><th>Aqueous g/L</th><th>Organic g/L</th></tr></thead><tbody>${[...pts].sort((a, b) => a.aq - b.aq).map((p, i) => `<tr><td>${i + 1}</td><td>${f(p.aq, 3)}</td><td>${f(p.org, 3)}</td></tr>`).join('')}</tbody></table>`
  const issues = [...(ext.ok ? [] : ext.errors), ...ext.warnings, ...scrub.errors, ...(k.strip ? [...(strip.ok ? [] : strip.errors), ...strip.warnings] : [])]
  if (o.barrenMismatch) issues.push(`Stripping leaves ${fmt(strip.stripped, 2)} g/L on the organic but extraction assumes ${fmt(k.barren, 2)} g/L barren organic: the circuit does not close.`)
  if (ext.ok && k.oa / o.oaMin < 1.15) issues.push('O/A is within 15% of the minimum O/A; the stage count is very sensitive to isotherm error.')
  const [svgExt, svgSweep, svgStrip] = o.svgs

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(fileBase(k))}</title>
<style>
@page{size:A4;margin:16mm 14mm}
*{box-sizing:border-box}body{font-family:Inter,"Segoe UI",Arial,sans-serif;color:#111827;margin:0;background:#f3f4f6;font-size:11.5pt;line-height:1.45}
.page{max-width:820px;margin:24px auto;background:#fff;padding:36px 40px;box-shadow:0 1px 6px rgba(0,0,0,.08)}
header{display:flex;align-items:flex-end;justify-content:space-between;border-bottom:3px solid #93D419;padding-bottom:12px;margin-bottom:18px}
.brand{font-weight:800;font-size:13pt}.brand span{color:#4d7c0f}
h1{font-size:19pt;margin:4px 0 0}h2{font-size:13pt;margin:26px 0 8px;padding-bottom:4px;border-bottom:1px solid #e5e7eb;break-after:avoid}
h3{font-size:11pt;margin:14px 0 6px}
.meta{font-size:9.5pt;color:#4b5563;text-align:right}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0}
.c{border:1px solid #e5e7eb;border-radius:8px;padding:8px 10px}.c b{display:block;font-size:14pt;font-family:ui-monospace,Menlo,monospace}.c.hi{border-color:#93D419;background:#f7fee7}.c small{color:#6b7280;font-size:8.5pt}
table{border-collapse:collapse;width:100%;font-size:10pt}
.kv th{text-align:left;font-weight:600;color:#374151;width:45%;padding:3px 8px 3px 0;border-bottom:1px solid #f3f4f6}.kv td{padding:3px 0;border-bottom:1px solid #f3f4f6;font-family:ui-monospace,Menlo,monospace}
.grid th{background:#f9fafb;text-align:right;padding:4px 6px;border-bottom:1px solid #d1d5db}.grid td{text-align:right;padding:3px 6px;border-bottom:1px solid #f3f4f6;font-family:ui-monospace,Menlo,monospace}.grid th:first-child,.grid td:first-child{text-align:left}
.two{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.fig{margin:6px 0 2px;border:1px solid #e5e7eb;border-radius:8px;padding:6px;break-inside:avoid}.cap{font-size:9pt;color:#6b7280;margin:2px 0 10px}
.issues{border:1px solid #f59e0b;background:#fffbeb;border-radius:8px;padding:8px 12px;font-size:10pt}.issues li{margin:2px 0}
.note{font-size:9.5pt;color:#4b5563}
footer{margin-top:28px;padding-top:8px;border-top:1px solid #e5e7eb;font-size:8.5pt;color:#6b7280;display:flex;justify-content:space-between}
.toolbar{max-width:820px;margin:16px auto 0;display:flex;gap:8px;justify-content:flex-end}.toolbar button{font:600 10pt Inter,Arial,sans-serif;padding:8px 14px;border-radius:8px;border:1px solid #d1d5db;background:#fff;cursor:pointer}.toolbar button.p{background:#93D419;border-color:#93D419}
@media print{body{background:#fff}.page{box-shadow:none;margin:0;max-width:none;padding:0}.toolbar{display:none}h2{break-after:avoid}.fig,table{break-inside:avoid}}
</style></head><body>
<div class="toolbar"><button class="p" onclick="window.print()">Print / save as PDF</button></div>
<div class="page">
<header><div><div class="brand">Hydro<span>Core</span> · SX staging</div><h1>Solvent extraction staging report</h1></div>
<div class="meta">${esc(k.project || 'Project not named')}<br>Case: ${esc(k.caseName || '—')}<br>${k.author ? `Prepared by ${esc(k.author)}<br>` : ''}${date}</div></header>

<h2>1. Summary</h2>
<div class="cards">
<div class="c hi"><small>Extraction stages to install</small><b>${ext.ok ? ext.wholeStages : '—'}</b></div>
<div class="c"><small>${scrubOn ? 'Overall recovery' : 'Extraction'}</small><b>${f(scrubOn ? o.recovery : ext.extractionPct, 1)}%</b></div>
<div class="c"><small>Loaded organic</small><b>${f(ext.loaded, 2)} g/L</b></div>
<div class="c"><small>Metal recovered</small><b>${f(o.metalTd, 1)} t/d</b></div>
${scrubOn ? `<div class="c hi"><small>${sName} stages</small><b>${k.scrub.stages}</b></div>
<div class="c"><small>${sName} liquor</small><b>${f(scrub.liquorFlow, 1)} m³/h</b></div>
<div class="c"><small>Organic to strip</small><b>${f(scrub.metalOrg, 2)} g/L</b></div>
<div class="c"><small>Impurities to strip</small><b>${f(scrub.rows.reduce((a, r) => a + r.toStripKgd, 0), 1)} kg/d</b></div>` : ''}
${k.strip ? `<div class="c hi"><small>Strip stages to install</small><b>${strip.ok ? strip.wholeStages : '—'}</b></div>
<div class="c"><small>Stripping</small><b>${f(strip.stripPct, 1)}%</b></div>
<div class="c"><small>Stripped organic</small><b>${f(strip.stripped, 2)} g/L</b></div>
<div class="c"><small>Electrolyte flow</small><b>${f(o.elFlow, 0)} m³/h</b></div>` : ''}
</div>
<p class="note">${esc(metalName)} solvent extraction with ${esc(k.extractant || 'the extractant tested')}. ${ext.ok ? `A PLS of ${f(k.feed, 2)} g/L${scrubOn && recycle ? ` (${f(scrub.feedAq, 2)} g/L after mixing with the ${sName.toLowerCase()} liquor)` : ''} is extracted to a ${f(k.raff, 2)} g/L raffinate at O/A ${f(k.oa, 2)} (${f(k.oa / o.oaMin, 2)} × the minimum O/A of ${f(o.oaMin, 3)}), which needs ${f(ideal.stages, 2)} theoretical stages, or ${ext.wholeStages} mixer-settlers at ${k.eff}% stage efficiency.` : 'The extraction case does not solve with these inputs; see the issues below.'}${scrubOn ? ` The loaded organic passes ${k.scrub.stages} ${sName.toLowerCase()} stage${k.scrub.stages > 1 ? 's' : ''} at O/A ${f(k.scrub.oa, 1)} before stripping.` : ''}${k.strip && strip.ok ? ` Stripping to a ${f(k.advance, 1)} g/L advance electrolyte from ${f(k.spent, 1)} g/L spent at strip O/A ${f(k.soa, 2)} needs ${strip.wholeStages} stage${strip.wholeStages > 1 ? 's' : ''} and leaves ${f(strip.stripped, 2)} g/L on the stripped organic.` : ''}</p>
${issues.length ? `<div class="issues"><b>Issues to review</b><ul>${issues.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}

<h2>2. Extraction</h2>
<div class="two"><div><h3>Inputs</h3>${kv([
    ['Metal', esc(metalName)], ['Extractant / diluent', esc(k.extractant || '—')], ['PLS flow', `${f(k.flow, 0)} m³/h`], ['PLS grade', `${f(k.feed, 3)} g/L`], ['Target raffinate', `${f(k.raff, 3)} g/L`],
    ['O/A ratio', f(k.oa, 3)], ['Barren organic', `${f(k.barren, 3)} g/L`], ['Stage efficiency', `${k.eff}%`], ['Availability', `${k.avail}%`], ['Isotherm', esc(modelText(k.isoModel, k.iso))],
  ])}</div><div><h3>Results</h3>${kv([
    ['Theoretical stages', ideal.ok ? f(ideal.stages, 2) : '—'], [`Stages at ${k.eff}% efficiency`, ext.ok ? f(ext.stages, 2) : '—'], ['Stages to install', ext.ok ? String(ext.wholeStages) : '—'],
    ['Extraction', `${f(ext.extractionPct, 1)}%`], ['Loaded organic', `${f(ext.loaded, 3)} g/L`], ['Net transfer', `${f(ext.loaded - k.barren, 3)} g/L`],
    ['Minimum O/A (pinch)', f(o.oaMin, 3)], ['O/A ÷ O/A min', f(k.oa / o.oaMin, 2)], ['Approach to max load', `${f((ext.loaded / o.maxLoad) * 100, 0)}%`],
    ['Organic flow', `${f(o.orgFlow, 0)} m³/h`], ['Metal recovered', `${f(o.metalTd, 2)} t/d · ${f(o.metalTy, 0)} t/y`],
  ])}</div></div>
${svgExt ? `<div class="fig">${svgExt}</div><p class="cap">Figure 1. Extraction McCabe-Thiele diagram at ${k.eff}% stage efficiency. Stage 1 is the PLS / loaded-organic end.</p>` : ''}
${svgSweep ? `<div class="fig">${svgSweep}</div><p class="cap">Figure 2. Extraction stages against O/A for the same PLS, raffinate and barren organic. The dot is the design O/A.</p>` : ''}
<div class="two"><div><h3>Stage balance (g/L)</h3>${ext.rows.length ? stageTable(ext.rows) : '<p class="note">—</p>'}</div><div><h3>Extraction isotherm test points</h3>${isoTable(k.iso)}</div></div>

${scrubOn ? `<h2>3. ${sName}</h2>
<div class="two"><div><h3>Inputs</h3>${kv([
    ['Stages', String(k.scrub.stages)], [`${sName} O/A`, f(k.scrub.oa, 2)], ['Stage efficiency', `${k.scrub.eff}%`], ['PLS entrained in organic', `${f(k.scrub.ppm, 0)} ppm v/v`],
    ...(k.scrub.mode === 'scrub' ? [[`${esc(k.metal)} in scrub liquor`, `${f(k.scrub.metalIn, 2)} g/L`], [`D of ${esc(k.metal)} (org/aq)`, f(k.scrub.metalD, 2)]] as [string, string][] : []),
    ['Spent liquor goes to', recycle ? 'PLS (back to extraction)' : 'Bleed / leach circuit'],
  ])}</div><div><h3>Results</h3>${kv([
    ['Liquor flow', `${f(scrub.liquorFlow, 2)} m³/h`], ['Aqueous to extraction', `${f(scrub.aqFlow, 1)} m³/h`], ['Metal grade to extraction', `${f(scrub.feedAq, 3)} g/L`],
    ['Metal on organic to strip', `${f(scrub.metalOrg, 3)} g/L`], [scrub.metalOutTd < 0 ? 'Metal loaded from liquor' : 'Metal leaving with liquor', `${f(Math.abs(scrub.metalOutTd), 3)} t/d`], ['Overall recovery', `${f(o.recovery, 1)}%`],
  ])}</div></div>
<h3>Impurities on the organic</h3><table class="grid"><thead><tr><th>Metal</th><th>PLS g/L</th><th>On organic g/L</th>${k.scrub.mode === 'scrub' ? '<th>D</th>' : ''}<th>Before mg/L</th><th>After mg/L</th><th>Removed</th><th>To strip kg/d</th></tr></thead><tbody>${scrub.rows.map((r, i) => `<tr><td>${esc(r.name || '—')}</td><td>${f(k.scrub.imps[i].pls, 3)}</td><td>${f(k.scrub.imps[i].org, 3)}</td>${k.scrub.mode === 'scrub' ? `<td>${f(k.scrub.imps[i].D, 3)}</td>` : ''}<td>${f(r.before * 1000, 2)}</td><td>${f(r.after * 1000, 2)}</td><td>${isFinite(r.removal) ? `${f(r.removal, 1)}%` : '—'}</td><td>${f(r.toStripKgd, 2)}</td></tr>`).join('')}</tbody></table>
<p class="cap">Before and after are totals per litre of organic: co-extracted metal plus metal in the entrained droplets.</p>` : ''}

${k.strip ? `<h2>${scrubOn ? 4 : 3}. Stripping</h2>
<div class="two"><div><h3>Inputs</h3>${kv([
    [scrubOn ? `Loaded organic (after ${sName.toLowerCase()})` : 'Loaded organic (from extraction)', `${f(scrub.metalOrg, 3)} g/L`], ['Spent electrolyte', `${f(k.spent, 2)} g/L`], ['Advance electrolyte', `${f(k.advance, 2)} g/L`], ['Strip O/A', f(k.soa, 3)], ['Stage efficiency', `${k.seff}%`], ['Strip isotherm', esc(modelText(k.stripModel, k.stripIso))],
  ])}</div><div><h3>Results</h3>${kv([
    ['Theoretical stages', stripIdeal.ok ? f(stripIdeal.stages, 2) : '—'], [`Stages at ${k.seff}% efficiency`, strip.ok ? f(strip.stages, 2) : '—'], ['Stages to install', strip.ok ? String(strip.wholeStages) : '—'],
    ['Stripped organic', `${f(strip.stripped, 3)} g/L`], ['Stripping', `${f(strip.stripPct, 1)}%`], ['Electrolyte flow', `${f(o.elFlow, 0)} m³/h`],
    ['Metal to tankhouse', `${f((o.elFlow * (k.advance - k.spent) * 24) / 1000, 2)} t/d`],
  ])}</div></div>
${svgStrip ? `<div class="fig">${svgStrip}</div><p class="cap">Figure 3. Stripping McCabe-Thiele diagram at ${k.seff}% stage efficiency. Stage 1 is the loaded-organic / advance-electrolyte end.</p>` : ''}
<div class="two"><div><h3>Stage balance (g/L)</h3>${strip.rows.length ? stageTable(strip.rows) : '<p class="note">—</p>'}</div><div><h3>Strip isotherm test points</h3>${isoTable(k.stripIso)}</div></div>` : ''}

<h2>${3 + (k.strip ? 1 : 0) + (scrubOn ? 1 : 0)}. Method and assumptions</h2>
<ul class="note">
<li>Counter-current mixer-settlers, solved graphically by McCabe-Thiele. Isotherms are either interpolated linearly between the test points (held flat beyond the last point) or drawn from a fitted Langmuir, Freundlich or linear model, as stated in the inputs. Models are fitted by linearised least squares; R² is on organic loading.</li>
<li>Extraction operating line: organic = barren + (aqueous − raffinate) / (O/A). Stripping operating line: organic = stripped + (aqueous − spent) / (strip O/A).</li>
<li>Stage efficiency is a Murphree efficiency on the phase losing metal (aqueous in extraction, organic in stripping); the steps stop short of the isotherm by that fraction.</li>
<li>Minimum O/A is the O/A at which the extraction operating line first touches the isotherm. ${scrubOn ? 'Organic losses and degradation are' : 'Entrainment, wash stages, aqueous recycle and organic degradation are'} not included.</li>${scrubOn ? `
<li>${sName}: counter-current stages with ideal dilution of the entrained PLS droplets${k.scrub.mode === 'scrub' ? ' and a constant distribution ratio D for each metal' : '; co-extracted metals are assumed to stay on the organic'}, both at the stage efficiency given. Entrainment is the same leaving every stage. Entrained pay metal is left out of the metal balance, and build-up of impurities through the liquor recycle is not modelled.</li>` : ''}
<li>These are screening estimates for sizing and test planning. Confirm stage counts, kinetics and phase disengagement with continuous pilot runs.</li>
</ul>
${k.notes ? `<h3>Notes</h3><p class="note">${esc(k.notes).replace(/\n/g, '<br>')}</p>` : ''}
<footer><span>Generated with HydroCore · hydrometinsight.com/hydrocore</span><span>${date}</span></footer>
</div></body></html>`
}
