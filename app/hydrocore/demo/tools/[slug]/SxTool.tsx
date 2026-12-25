'use client'

import { useMemo, useRef, useState } from 'react'
import { useCalc, useSaved } from '../../calc/store'
import { isoOrg, type IsoPoint } from '@/lib/hydrocore/calcs'
import { extractionStages, stripStages, minOA, oaSweep, effectiveIso, fitModel, r2, DEFAULT_MODEL, scrubChain, fillScrub, reagentText, hasStrength, DEFAULT_SCRUB, DEFAULT_STRIP2, type ScrubCase, type ScrubChain, type StripCase, type StageRow, type IsoModel, type IsoKind } from '@/lib/hydrocore/sx'
import { Num, Big, Pick, card, fmt, IsoIn, EXAMPLE_ISO } from './Tools'
import ScrubSection, { bankName, addButton, MAX_BANKS } from './ScrubSection'
import SxCircuit, { type CircuitBank } from './SxCircuit'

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
  /** Further scrub / wash and strip banks, in the order the organic meets them. */
  moreScrubs: ScrubCase[]; moreStrips: StripCase[]
}
const DEFAULT: Case = {
  project: '', caseName: 'Base case', author: '', metal: 'Cu', extractant: 'Aldoxime / ketoxime, 20% v/v (example)', notes: '',
  iso: EXAMPLE_ISO, feed: 3, raff: 0.3, oa: 0.4, barren: 1.0, eff: 90, flow: 500, avail: 95,
  strip: true, stripIso: EXAMPLE_STRIP, spent: 35, advance: 50, soa: 2.2, seff: 90,
  isoModel: DEFAULT_MODEL, stripModel: { ...DEFAULT_MODEL, qmax: 6, K: 0.02, Kf: 0.002, n: 0.5, D: 0.04 },
  scrub: DEFAULT_SCRUB, moreScrubs: [], moreStrips: [],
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

function McCabe({ title, iso, dots, op, path, xMin = 0, xMax, yMax, theme, labelSide = 'left', unit = 'g/L' }: {
  title: string; iso: IsoPoint[]; dots: IsoPoint[]; op: [IsoPoint, IsoPoint]; path: IsoPoint[]; xMin?: number; xMax: number; yMax: number; theme: Theme; labelSide?: 'left' | 'inside'; unit?: string
}) {
  const c = TH[theme]
  const W = 620, H = 380, L = 56, B = 44, T = 16, R = 16
  const sx = (v: number) => L + ((v - xMin) / (xMax - xMin)) * (W - L - R)
  const sy = (v: number) => H - B - (v / yMax) * (H - B - T)
  const isoPath = Array.from({ length: 100 }, (_, i) => { const a = xMin + ((xMax - xMin) * i) / 99; return `${i ? 'L' : 'M'}${sx(a).toFixed(1)} ${sy(Math.min(isoOrg(iso, a), yMax)).toFixed(1)}` }).join('')
  const stepPath = path.map((p, i) => `${i ? 'L' : 'M'}${sx(p.aq).toFixed(1)} ${sy(p.org).toFixed(1)}`).join('')
  // stage numbers at the corners that touch the (pseudo) equilibrium line: every second point from index 1
  const corners = path.filter((_, i) => i % 2 === 1)
  const fmtT = (v: number) => (Math.abs(v) >= 10 ? String(Math.round(v)) : String(+v.toPrecision(3)))
  return (
    <svg role="img" aria-label={title} viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto max-h-[62vh] w-full" xmlns="http://www.w3.org/2000/svg" style={{ background: c.bg }}>
      {ticksFrom(0, yMax).map((v) => <g key={`y${v}`}><line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke={c.grid} /><text x={L - 8} y={sy(v) + 4} textAnchor="end" fontSize="11" fill={c.tick} fontFamily="ui-monospace, Menlo, monospace">{fmtT(v)}</text></g>)}
      {ticksFrom(xMin, xMax).map((v) => <text key={`x${v}`} x={sx(v)} y={H - B + 18} textAnchor="middle" fontSize="11" fill={c.tick} fontFamily="ui-monospace, Menlo, monospace">{fmtT(v)}</text>)}
      <path d={`M${L} ${T}V${H - B}H${W - R}`} stroke={c.axis} fill="none" />
      <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" fontSize="12" fill={c.label} fontFamily="Inter, Arial, sans-serif">{`Aqueous, ${unit}`}</text>
      <text x={14} y={(T + H - B) / 2} textAnchor="middle" fontSize="12" fill={c.label} fontFamily="Inter, Arial, sans-serif" transform={`rotate(-90 14 ${(T + H - B) / 2})`}>{`Organic, ${unit}`}</text>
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
  const [saved, setK] = useSaved<Case>('case', DEFAULT)
  const inputs = useMemo<Case>(() => ({ ...saved, scrub: fillScrub(saved.scrub), moreScrubs: saved.moreScrubs.map(fillScrub) }), [saved])
  const k = useMemo<Case>(() => (calc ? { ...inputs, project: calc.info.project, caseName: calc.name, author: calc.info.preparedBy } : inputs), [inputs, calc])
  const set = <K extends keyof Case>(key: K, v: Case[K]) => setK((c) => ({ ...c, [key]: v }))

  const eff = k.eff / 100
  // The scrub liquor can return to extraction, so the feed that extraction sees comes from the scrub balance
  const scrubsIn = useMemo(() => (k.scrub.mode === 'off' ? [] : [k.scrub, ...k.moreScrubs]), [k.scrub, k.moreScrubs])
  const scrub = useMemo(() => scrubChain({ banks: scrubsIn, flow: k.flow, feed: k.feed, raff: k.raff, oa: k.oa, barren: k.barren }), [scrubsIn, k.flow, k.feed, k.raff, k.oa, k.barren])
  const scrubOn = scrubsIn.length > 0 && scrub.ok
  const nScrub = scrub.banks.length
  const feedAq = scrub.feedAq, toStrip = scrub.metalOrg
  const isoUse = useMemo(() => effectiveIso(k.iso, k.isoModel, Math.max(k.feed, feedAq)), [k.iso, k.isoModel, k.feed, feedAq])
  const ideal = useMemo(() => extractionStages({ pts: isoUse, feedAq, raffAq: k.raff, oa: k.oa, barrenOrg: k.barren, eff: 1 }), [isoUse, feedAq, k.raff, k.oa, k.barren])
  const ext = useMemo(() => extractionStages({ pts: isoUse, feedAq, raffAq: k.raff, oa: k.oa, barrenOrg: k.barren, eff }), [isoUse, feedAq, k.raff, k.oa, k.barren, eff])
  const oaMin = useMemo(() => minOA({ pts: isoUse, feedAq, raffAq: k.raff, barrenOrg: k.barren }), [isoUse, feedAq, k.raff, k.barren])
  const sweep = useMemo(() => oaSweep({ pts: isoUse, feedAq, raffAq: k.raff, oa: k.oa, barrenOrg: k.barren, eff }, oaMin), [isoUse, feedAq, k.raff, k.oa, k.barren, eff, oaMin])
  const orgFlow = scrub.orgFlow
  const strips = useMemo(() => {
    const first: StripCase = { metal: -1, iso: k.stripIso, model: k.stripModel, spent: k.spent, advance: k.advance, oa: k.soa, eff: k.seff }
    const imps = scrubOn ? scrub.banks[scrub.banks.length - 1].rows.map((x) => ({ name: x.name || 'Impurity', left: x.after })) : []
    return runStrips([first, ...k.moreStrips], toStrip, k.metal, imps, orgFlow)
  }, [k.stripIso, k.stripModel, k.spent, k.advance, k.soa, k.seff, k.moreStrips, k.metal, toStrip, scrubOn, scrub, orgFlow])

  const isoE = useMemo(() => [...isoUse].sort((a, b) => a.aq - b.aq), [isoUse])
  const dotsE = useMemo(() => [...k.iso].sort((a, b) => a.aq - b.aq), [k.iso])
  const maxLoad = isoOrg(isoE, feedAq)
  // Net of any metal brought in with the scrub liquors
  const metalTd = scrubOn ? (orgFlow * (toStrip - k.barren) * 24) / 1000 - scrub.metalInTd : (k.flow * (k.feed - k.raff) * 24) / 1000
  const recovery = k.flow * k.feed > 0 ? (metalTd * 1000) / 24 / (k.flow * k.feed) * 100 : NaN
  const metalTy = metalTd * 365 * (k.avail / 100)
  // Pay metal left on the organic after the last strip that takes it
  const payStrips = strips.filter((x) => x.pay)
  const finalOrg = ([...payStrips].reverse().find((x) => x.res.ok) ?? payStrips[0]).res.stripped
  const barrenMismatch = k.strip && payStrips.every((x) => x.res.ok) && finalOrg > k.barren + 0.02
  const totalStages = ext.ok && strips.every((x) => x.res.ok) ? ext.wholeStages + strips.reduce((a, x) => a + x.res.wholeStages, 0) + (scrubOn ? scrub.banks.reduce((a, b) => a + b.s.stages, 0) : 0) : NaN

  // chart extents
  const exMax = Math.max(k.feed, feedAq, ...dotsE.map((p) => p.aq)) * 1.05
  const eyMax = Math.max(ext.loaded, isoOrg(isoE, exMax), ...dotsE.map((p) => p.org)) * 1.1

  const extChart = (theme: Theme) => <McCabe title="Extraction McCabe-Thiele diagram" theme={theme} iso={isoE} dots={dotsE} op={[{ aq: k.raff, org: k.barren }, { aq: feedAq, org: ext.loaded }]} path={ext.path} xMax={exMax} yMax={eyMax} labelSide="inside" />
  const scrubChart = (i: number, theme: Theme) => {
    const z = scrub.banks[i]?.size
    return z?.ok && <McCabe title={`${bankName(scrub.banks[i].s, i, nScrub)} McCabe-Thiele diagram`} theme={theme} iso={[{ aq: 0, org: 0 }, { aq: z.xOut * 2, org: z.xOut * 2 * z.slope }]} dots={[]} op={[{ aq: 0, org: z.yOut }, { aq: z.xOut, org: z.yIn }]} path={z.path} xMax={z.xOut * 1.12} yMax={z.yIn * 1.15} labelSide="inside" unit="mg/L" />
  }
  const sweepChart = (theme: Theme) => <Sweep data={sweep} oa={k.oa} oaMin={oaMin} theme={theme} />

  const q = (flow: number) => `${fmt(flow, flow < 10 ? 1 : 0)} m³/h`
  const g = (v: number) => (isFinite(v) ? `${fmt(v, 2)} g/L` : '—')
  const amount = (v: number, pay: boolean) => (!isFinite(v) ? '—' : pay ? g(v) : `${fmt(v * 1000, 1)} mg/L`)
  const circuitBanks: CircuitBank[] = [
    ...(scrubOn ? scrub.banks.map((b, i): CircuitBank => {
      const wash = b.s.mode === 'wash', name = bankName(b.s, i, nScrub), back = b.s.to === 'pls'
      return {
        title: name, prefix: `${wash ? 'W' : 'Sc'}${nScrub > 1 ? `${i + 1}.` : ''}`, stages: b.s.stages, recycle: back,
        fresh: { name: reagentText(b.s).slice(0, 24), lines: [q(b.liquorFlow), ...(hasStrength(b.s) ? [`${fmt(b.s.strength, 1)} g/L`] : [])] },
        spent: { name: back ? 'Spent to PLS' : 'Spent to bleed', lines: back && i === 0 ? [] : [q(b.liquorFlow)] },
        org: { name: wash ? 'Washed organic' : 'Scrubbed organic', lines: [g(b.metalOrg)] },
      }
    }) : []),
    ...(k.strip ? strips.map((x, i): CircuitBank => ({
      title: strips.length > 1 ? `Strip ${i + 1}` : 'Stripping', prefix: strips.length > 1 ? `S${i + 1}.` : 'S', stages: x.res.ok ? x.res.wholeStages : 0, recycle: false,
      fresh: { name: i ? `Strip liquor ${i + 1}` : 'Spent electrolyte', lines: [q(x.flow), amount(x.c.spent, x.pay)] },
      spent: { name: i ? `${x.metal} strip liquor` : 'Advance electrolyte', lines: [q(x.flow), amount(x.c.advance, x.pay)] },
      org: { name: 'Stripped organic', lines: x.res.ok ? [`${x.metal} ${amount(x.res.stripped, x.pay)}`] : [] },
    })) : []),
  ]
  const circuitChart = (theme: Theme) => ext.ok && (
    <SxCircuit theme={theme} extraction={ext.wholeStages} banks={circuitBanks}
      loop={k.strip ? `Stripped organic back to extraction · ${q(orgFlow)}${payStrips.every((x) => x.res.ok) ? ` · ${g(finalOrg)}` : ''}` : null}
      pls={{ name: 'PLS', lines: [q(k.flow), g(k.feed)] }} raffinate={{ name: 'Raffinate', lines: [q(scrub.aqFlow), g(k.raff)] }}
      barren={{ name: 'Barren organic', lines: [g(k.barren)] }} loaded={{ name: 'Loaded organic', lines: [g(ext.loaded)] }} />
  )
  const circuitName = [`${ext.wholeStages}E`, ...circuitBanks.map((b) => `${b.stages || '?'}${b.prefix.replace(/[\d.]/g, '')}`)].join(' + ')

  // Dropping an impurity must drop it from every bank that refers to it by position
  const setFirstScrub = (v: ScrubCase) => setK((c) => {
    const old = fillScrub(c.scrub)
    if (v.imps.length >= old.imps.length) return { ...c, scrub: v }
    const at = old.imps.findIndex((x, j) => v.imps[j] !== x)
    const move = (key: number) => (key > at ? key - 1 : key)
    return {
      ...c, scrub: { ...v, key: Math.max(0, move(v.key)) },
      moreScrubs: c.moreScrubs.map((x) => ({ ...x, key: Math.max(0, move(x.key)), imps: x.imps.filter((_, j) => j !== at) })),
      moreStrips: c.moreStrips.map((x) => (x.metal === at ? DEFAULT_STRIP2 : { ...x, metal: move(x.metal) })),
    }
  })
  const setStrip = (i: number, v: StripCase) => (i ? set('moreStrips', k.moreStrips.map((x, j) => (j === i - 1 ? v : x))) : setK((c) => ({ ...c, stripIso: v.iso, stripModel: v.model, spent: v.spent, advance: v.advance, soa: v.oa, seff: v.eff })))

  // hidden print-theme charts, serialised into the report
  const printRef = useRef<HTMLDivElement>(null)
  const svgOf = (sel: string) => printRef.current?.querySelector(`${sel} svg`)?.outerHTML ?? ''
  const report = () => buildReport({ k, ext, ideal, strips, oaMin, maxLoad, orgFlow, metalTd, metalTy, barrenMismatch, finalOrg, scrub, scrubOn, recovery, svg: svgOf })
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
          <button type="button" onClick={() => download(`${fileBase(k)}.csv`, buildCsv(k, ext, strips, scrubOn ? scrub : null), 'text/csv')} className="h-10 rounded-lg border border-[#1f2b45] px-3 text-sm font-semibold text-slate-200 hover:bg-white/5">CSV</button>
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
      <ScrubSection first={k.scrub} more={k.moreScrubs} onFirst={setFirstScrub} onMore={(v) => set('moreScrubs', v)} chain={scrub} metal={k.metal === 'Other' ? 'Metal' : k.metal} extOk={ext.ok} chart={(i) => scrubChart(i, 'screen')}
        stageTable={(i) => { const b = scrub.banks[i]; return b && <StageTable title={`${bankName(b.s, i, nScrub)} stage balance · ${b.s.imps[Math.min(b.s.key, b.s.imps.length - 1)]?.name || 'impurity'}`} rows={b.size.rows} note={`mg/L${b.s.size === 'target' ? ', at the removal target' : ''}. Stage 1 is the loaded-organic end; the liquor runs from the last stage to stage 1.`} /> }} />

      {/* ---------- stripping ---------- */}
      <section className={`${card} flex items-center gap-3`}>
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={k.strip} onChange={(e) => set('strip', e.target.checked)} className="h-4 w-4 accent-[#93D419]" />
          Include stripping
        </label>
        <span className="text-xs text-slate-500">Strips the loaded organic from extraction into the electrolyte, and checks the stripped organic against the barren organic you assumed.</span>
      </section>
      {k.strip && strips.map((x, i) => (
        <StripBank key={i} i={i} n={strips.length} x={x} payName={k.metal === 'Other' ? 'Pay metal' : k.metal} imps={scrubOn ? k.scrub.imps.map((c) => c.name) : []} impsLeft={scrubOn ? scrub.banks[nScrub - 1].rows.map((q) => q.after) : []}
          from={i ? `strip ${i}` : scrubOn ? (scrub.banks[nScrub - 1].s.mode === 'scrub' ? 'scrubbing' : 'washing') : 'extraction'} totalStages={totalStages}
          onChange={(v) => setStrip(i, v)} onRemove={i ? () => set('moreStrips', k.moreStrips.filter((_, j) => j !== i - 1)) : undefined}
          mismatch={barrenMismatch && x === payStrips[payStrips.length - 1] ? { barren: k.barren, use: () => set('barren', +finalOrg.toFixed(2)) } : null} />
      ))}
      {k.strip && strips.length < MAX_BANKS && <button type="button" onClick={() => set('moreStrips', [...k.moreStrips, DEFAULT_STRIP2])} className={addButton}>+ Add another strip</button>}

      {ext.ok && (
        <section className={card}>
          <h2 className="mb-3 text-sm font-bold">Circuit · {circuitName}</h2>
          <div className="overflow-x-auto">{circuitChart('screen')}</div>
          <p className="mt-2 text-[11px] text-slate-400">Yellow is organic, blue is aqueous. Each box is one mixer-settler; the two phases run counter-current. The drawing follows the stage counts above.</p>
        </section>
      )}

      <section className={card}>
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">Notes for the report<textarea value={k.notes} onChange={(e) => set('notes', e.target.value)} rows={3} placeholder="Test conditions, assumptions, next steps…" className="rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 py-2 text-sm font-normal text-white focus:border-[#93D419] focus:outline-none" /></label>
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          Method: graphical McCabe-Thiele for counter-current mixer-settlers, with linear interpolation between isotherm points. Stage efficiency is applied as a Murphree efficiency on the phase being stripped of metal (aqueous in extraction, organic in stripping). Results are screening estimates for sizing and test planning; confirm with continuous pilot runs. Inputs are saved to your account.
        </p>
      </section>

      {/* print-theme charts for the report (not shown) */}
      <div ref={printRef} aria-hidden="true" className="hidden">
        <div data-main>
          <div data-ext>{extChart('print')}</div>
          <div data-sweep>{sweepChart('print')}</div>
        </div>
        <div data-circuit>{circuitChart('print')}</div>
        {scrubOn && scrub.banks.map((_, i) => <div key={i} data-scrub={i}>{scrubChart(i, 'print')}</div>)}
        {k.strip && strips.map((x, i) => <div key={i} data-strip={i}><StripChart x={x} theme="print" /></div>)}
      </div>
    </div>
  )
}

/* ---------------- strip banks ---------------- */

type StripRun = { c: StripCase; pay: boolean; metal: string; loaded: number; flow: number; iso: IsoPoint[]; res: ReturnType<typeof stripStages>; ideal: ReturnType<typeof stripStages> }

/** Strip banks in series on the organic. Each takes the pay metal or one impurity; the others pass through unchanged. */
function runStrips(list: StripCase[], payIn: number, payName: string, imps: { name: string; left: number }[], orgFlow: number): StripRun[] {
  let payLeft = payIn, payFailed = false
  const left = imps.map((x) => x.left)
  return list.map((c) => {
    const pay = c.metal < 0, known = pay || c.metal < imps.length
    const loaded = pay ? payLeft : known ? left[c.metal] : NaN
    const blocked = !known ? 'This strip takes an impurity, but no scrub / wash is solved to say how much is on the organic. Switch scrub / wash on or pick another metal.'
      : pay && payFailed ? 'An earlier strip does not solve yet, so the metal arriving here is not known.' : ''
    const pts = effectiveIso(c.iso, c.model, c.advance)
    const at = (eff: number) => {
      const x = stripStages({ pts, loadedOrg: loaded, spentAq: c.spent, advanceAq: c.advance, oa: c.oa, eff })
      return blocked ? { ...x, ok: false, errors: [blocked], warnings: [], path: [], rows: [], stripped: NaN, stripPct: NaN } : x
    }
    const res = at(c.eff / 100)
    if (res.ok) { if (pay) payLeft = res.stripped; else left[c.metal] = res.stripped } else if (pay) payFailed = true
    return { c, pay, metal: pay ? payName : known ? imps[c.metal].name : 'Impurity', loaded, flow: c.oa > 0 ? orgFlow / c.oa : NaN, iso: [...pts].sort((a, b) => a.aq - b.aq), res, ideal: at(1) }
  })
}

const times = (pts: IsoPoint[], m: number) => (m === 1 ? pts : pts.map((p) => ({ aq: p.aq * m, org: p.org * m })))

function StripChart({ x, theme }: { x: StripRun; theme: Theme }) {
  const { c, res, loaded } = x
  if (!isFinite(loaded) || !isFinite(res.stripped)) return <p className="py-6 text-sm text-slate-400">The diagram shows once this strip has metal arriving.</p>
  const m = x.pay ? 1 : 1000 // impurities are drawn in mg/L
  const dots = c.model.kind === 'points' || x.pay ? [...c.iso].sort((a, b) => a.aq - b.aq) : []
  const xMin = Math.max(0, Math.min(c.spent, ...dots.map((p) => p.aq)) * 0.9)
  const xMax = Math.max(c.advance, ...dots.map((p) => p.aq)) * 1.04
  const yMax = Math.max(loaded, ...dots.map((p) => p.org)) * 1.12
  return <McCabe title="Stripping McCabe-Thiele diagram" theme={theme} iso={times(x.iso, m)} dots={times(dots, m)} op={[{ aq: c.spent * m, org: res.stripped * m }, { aq: c.advance * m, org: loaded * m }]} path={times(res.path, m)} xMin={xMin * m} xMax={xMax * m} yMax={yMax * m} labelSide="left" unit={x.pay ? 'g/L' : 'mg/L'} />
}

function StripBank({ i, n, x, payName, imps, impsLeft, from, totalStages, onChange, onRemove, mismatch }: { i: number; n: number; x: StripRun; payName: string; imps: string[]; impsLeft: number[]; from: string; totalStages: number; onChange: (v: StripCase) => void; onRemove?: () => void; mismatch: { barren: number; use: () => void } | null }) {
  const { c, res, ideal, flow } = x
  const set = <K extends keyof StripCase>(key: K, v: StripCase[K]) => onChange({ ...c, [key]: v })
  const name = n > 1 ? `Strip ${i + 1}` : 'Stripping'
  const m = x.pay ? 1 : 1000, unit = x.pay ? 'g/L' : 'mg/L'
  // Impurity grades are far below the pay metal, so start from numbers that fit what is on the organic
  const pickMetal = (v: number) => {
    if (v < 0) return onChange(DEFAULT_STRIP2)
    const y = impsLeft[v] || 0.01
    onChange({ ...DEFAULT_STRIP2, metal: v, oa: 5, spent: 0, advance: +(y * 5 * 0.8).toPrecision(2), model: { ...DEFAULT_STRIP2.model, kind: 'linear', D: 0.05 } })
  }
  return (
    <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
      <div className="flex flex-col gap-5">
        <section className={`${card} flex flex-col gap-4`}>
          <div className="flex items-center">
            <h2 className="text-sm font-bold">{name} · operating conditions</h2>
            {onRemove && <button type="button" onClick={onRemove} aria-label={`Remove ${name}`} className="ml-auto text-xs text-slate-400 hover:text-red-300">Remove</button>}
          </div>
          {i > 0 && <Pick label="Metal stripped here" value={String(x.pay ? -1 : c.metal)} onChange={(v) => pickMetal(Number(v))} options={[['-1', `${payName} (what is left)`], ...imps.map((q, j): [string, string] => [String(j), q || `Impurity ${j + 1}`]), ...(c.metal >= imps.length ? [[String(c.metal), 'Impurity (scrub / wash not solved)'] as [string, string]] : [])]} />}
          <div className="grid grid-cols-2 gap-3">
            <Num label={i ? 'Fresh strip liquor' : 'Spent electrolyte'} unit="g/L" value={c.spent} onChange={(v) => set('spent', v)} />
            <Num label={i ? 'Loaded strip liquor' : 'Advance electrolyte'} unit="g/L" value={c.advance} onChange={(v) => set('advance', v)} />
            <Num label="Strip O/A" value={c.oa} onChange={(v) => set('oa', v)} />
            <Num label="Stage efficiency" unit="%" value={c.eff} onChange={(v) => set('eff', v)} min={1} max={100} />
          </div>
          <p className="text-xs text-slate-500">{i ? `${x.metal} on the organic arriving here` : `Loaded organic comes from ${from}`}: <b className="font-mono text-slate-300">{fmt(x.loaded * m, 2)} {unit}</b>.</p>
        </section>
        <IsoTable title={n > 1 ? `${name} isotherm` : 'Strip isotherm'} pts={c.iso} onChange={(v) => set('iso', v)} onReset={() => set('iso', i ? DEFAULT_STRIP2.iso : EXAMPLE_STRIP)} model={c.model} onModel={(v) => set('model', v)} hint={i ? `Example values. Use your strip tests for ${x.metal} with this strip liquor.` : "Example points (organic left in equilibrium with each electrolyte grade). Use your strip tests at the plant's acid level."} />
      </div>
      <div className="flex flex-col gap-5 min-[1800px]:grid min-[1800px]:grid-cols-2 min-[1800px]:items-start">
        <div className="contents min-[1800px]:flex min-[1800px]:flex-col min-[1800px]:gap-5">
          <section className={card}>
            <h2 className="mb-2 text-sm font-bold">{name} · McCabe-Thiele{i ? ` for ${x.metal}` : ''}</h2>
            <StripChart x={x} theme="screen" />
            <p className="mt-1 text-[11px] text-slate-500">Stage 1 is the loaded-organic / {i ? 'loaded-liquor' : 'advance-electrolyte'} end. Operating line: organic = stripped + (aqueous − spent) / (strip O/A).</p>
          </section>
        </div>
        <div className="contents min-[1800px]:flex min-[1800px]:flex-col min-[1800px]:gap-5">
          <section className={card}>
            {res.ok ? (
              <div className="grid gap-3 sm:grid-cols-4">
                <Big label="Theoretical stages" value={ideal.ok ? fmt(ideal.stages, 2) : '—'} />
                <Big label={`Stages at ${c.eff}% eff.`} value={fmt(res.stages, 2)} />
                <Big label="Stages to install" value={String(res.wholeStages)} accent />
                <Big label="Stripping" value={fmt(res.stripPct, 1)} unit="%" />
                <Big label={i ? `${x.metal} left on organic` : 'Stripped organic'} value={fmt(res.stripped * m, 2)} unit={unit} />
                <Big label={i ? 'Strip liquor flow' : 'Electrolyte flow'} value={fmt(flow, 0)} unit="m³/h" />
                <Big label={i ? `${x.metal} to strip liquor` : 'Metal to tankhouse'} value={fmt((flow * (c.advance - c.spent) * 24) / (x.pay ? 1000 : 1), x.pay && !i ? 1 : 2)} unit={x.pay ? 't/d' : 'kg/d'} />
                <Big label="Total SX stages" value={isFinite(totalStages) ? String(totalStages) : '—'} />
              </div>
            ) : (
              <ul className="list-disc space-y-1 pl-5 text-sm text-amber-200">{res.errors.map((e) => <li key={e}>{e}</li>)}</ul>
            )}
            {res.warnings.map((w) => <p key={w} className="mt-2 text-xs text-amber-200/80">⚠ {w}</p>)}
            {mismatch && (
              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-amber-400/30 bg-amber-400/5 p-3 text-xs text-amber-100">
                <span>⚠ Stripping leaves {fmt(res.stripped, 2)} g/L on the organic, but extraction assumes a barren organic of {fmt(mismatch.barren, 2)} g/L. The circuit does not close.</span>
                <button type="button" onClick={mismatch.use} className="rounded-md bg-amber-300 px-2.5 py-1 font-bold text-[#0b1220]">Use {fmt(res.stripped, 2)} as barren</button>
              </div>
            )}
          </section>
          {res.rows.length > 0 && <StageTable title={n > 1 ? `${name} stage balance` : 'Stripping stage balance'} rows={x.pay ? res.rows : res.rows.map((q) => ({ n: q.n, aqIn: q.aqIn * m, aqOut: q.aqOut * m, orgIn: q.orgIn * m, orgOut: q.orgOut * m }))} note={x.pay ? undefined : 'mg/L. Flows run counter-current.'} />}
        </div>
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

function StageTable({ title, rows, note = 'g/L. Flows run counter-current: aqueous from stage 1 to the last stage, organic the other way.' }: { title: string; rows: StageRow[]; note?: string }) {
  return (
    <section className={card}>
      <h2 className="mb-2 text-sm font-bold">{title}</h2>
      <div className="overflow-x-auto">
        <table className="w-full font-mono text-xs">
          <thead><tr className="text-left font-sans text-slate-500"><th className="py-1 pr-3 font-semibold">Stage</th><th className="py-1 pr-3 text-right font-semibold">Aq in</th><th className="py-1 pr-3 text-right font-semibold">Aq out</th><th className="py-1 pr-3 text-right font-semibold">Org in</th><th className="py-1 text-right font-semibold">Org out</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.n} className="border-t border-[#1f2b45] text-slate-200"><td className="py-1 pr-3">{r.n}</td><td className="py-1 pr-3 text-right">{fmt(r.aqIn, 3)}</td><td className="py-1 pr-3 text-right">{fmt(r.aqOut, 3)}</td><td className="py-1 pr-3 text-right">{fmt(r.orgIn, 3)}</td><td className="py-1 text-right">{fmt(r.orgOut, 3)}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">{note}</p>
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

function buildCsv(k: Case, ext: ReturnType<typeof extractionStages>, strips: StripRun[], scrub: ScrubChain | null) {
  const L: (string | number)[][] = [['HydroCore SX staging', k.project, k.caseName], [], ['Extraction stage', 'Aq in g/L', 'Aq out g/L', 'Org in g/L', 'Org out g/L']]
  ext.rows.forEach((r) => L.push([r.n, r.aqIn, r.aqOut, r.orgIn, r.orgOut]))
  scrub?.banks.forEach((b, i) => {
    L.push([], [bankName(b.s, i, scrub.banks.length), 'Liquor', 'Stages', 'O/A', 'Liquor m3/h', 'Pay metal on organic out g/L'], ['', reagentText(b.s), b.s.stages, b.s.oa, b.liquorFlow, b.metalOrg])
    L.push(['Impurity', 'Before mg/L org', 'After mg/L org', 'Removed %', 'Leaving kg/d'])
    b.rows.forEach((r) => L.push([r.name, r.before * 1000, r.after * 1000, isFinite(r.removal) ? r.removal : '', r.toStripKgd]))
  })
  if (k.strip) strips.forEach((x, i) => { L.push([], [i ? `Strip ${i + 1} stage (${x.metal})` : 'Strip stage', 'Aq in g/L', 'Aq out g/L', 'Org in g/L', 'Org out g/L']); x.res.rows.forEach((r) => L.push([r.n, r.aqIn, r.aqOut, r.orgIn, r.orgOut])) })
  L.push([], ['Extraction isotherm aq g/L', 'org g/L']); k.iso.forEach((p) => L.push([p.aq, p.org]))
  if (k.strip) strips.forEach((x, i) => { L.push([], [i ? `Strip ${i + 1} isotherm aq g/L` : 'Strip isotherm aq g/L', 'org g/L']); x.c.iso.forEach((p) => L.push([p.aq, p.org])) })
  return L.map((r) => r.map((v) => (typeof v === 'number' ? +v.toFixed(5) : `"${String(v).replace(/"/g, '""')}"`)).join(',')).join('\n')
}

function buildReport(o: {
  k: Case; ext: ReturnType<typeof extractionStages>; ideal: ReturnType<typeof extractionStages>; strips: StripRun[]
  oaMin: number; maxLoad: number; orgFlow: number; metalTd: number; metalTy: number; barrenMismatch: boolean; finalOrg: number; scrub: ScrubChain; scrubOn: boolean; recovery: number; svg: (sel: string) => string
}) {
  const { k, ext, ideal, strips, scrub, scrubOn } = o
  const strip = strips[0].res, banks = scrubOn ? scrub.banks : [], recycle = banks.some((b) => b.s.to === 'pls')
  // Sections and figures are numbered as they are written
  let section = 2, figure = 2
  const f = (v: number, d = 2) => esc(fmt(v, d))
  const date = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  const metalName = METAL_OPTS.find((m) => m[0] === k.metal)?.[1] ?? k.metal
  const kv = (rows: [string, string][]) => `<table class="kv">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${b}</td></tr>`).join('')}</table>`
  const stageTable = (rows: StageRow[]) => `<table class="grid"><thead><tr><th>Stage</th><th>Aq in</th><th>Aq out</th><th>Org in</th><th>Org out</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.n}</td><td>${f(r.aqIn, 3)}</td><td>${f(r.aqOut, 3)}</td><td>${f(r.orgIn, 3)}</td><td>${f(r.orgOut, 3)}</td></tr>`).join('')}</tbody></table>`
  const isoTable = (pts: IsoPoint[]) => `<table class="grid"><thead><tr><th>#</th><th>Aqueous g/L</th><th>Organic g/L</th></tr></thead><tbody>${[...pts].sort((a, b) => a.aq - b.aq).map((p, i) => `<tr><td>${i + 1}</td><td>${f(p.aq, 3)}</td><td>${f(p.org, 3)}</td></tr>`).join('')}</tbody></table>`
  const issues = [...(ext.ok ? [] : ext.errors), ...ext.warnings, ...scrub.errors, ...(k.strip ? strips.flatMap((x, i) => [...(x.res.ok ? [] : x.res.errors), ...x.res.warnings].map((e) => (i ? `Strip ${i + 1}: ${e}` : e))) : [])]
  if (o.barrenMismatch) issues.push(`Stripping leaves ${fmt(o.finalOrg, 2)} g/L on the organic but extraction assumes ${fmt(k.barren, 2)} g/L barren organic: the circuit does not close.`)
  if (ext.ok && k.oa / o.oaMin < 1.15) issues.push('O/A is within 15% of the minimum O/A; the stage count is very sensitive to isotherm error.')
  const svgExt = o.svg('[data-ext]'), svgSweep = o.svg('[data-sweep]'), svgCircuit = o.svg('[data-circuit]')
  const scrubSection = (b: ScrubChain['banks'][number], i: number) => {
    const c = b.s, isScrub = c.mode === 'scrub', name = bankName(c, i, banks.length), keyName = c.imps[Math.min(c.key, c.imps.length - 1)]?.name || 'impurity', svg = o.svg(`[data-scrub="${i}"]`)
    return `<h2>${++section}. ${name}</h2>
<div class="two"><div><h3>Inputs</h3>${kv([
      ['Liquor', esc(reagentText(c))], ...(hasStrength(c) ? [['Strength', `${f(c.strength, 1)} g/L`]] as [string, string][] : []),
      ['Stages', c.size === 'target' ? `Calculated for ${f(c.target, 1)}% ${isScrub ? `${esc(keyName)} removal` : 'droplet removal'}` : `${c.stages}, set by hand`], ['O/A', f(c.oa, 2)], ['Stage efficiency', `${c.eff}%`], ['PLS entrained in organic', `${f(c.ppm, 0)} ppm v/v`],
      ...(isScrub ? [[`${k.metal} in scrub liquor`, `${f(c.metalIn, 2)} g/L`], [`D of ${k.metal} (org/aq)`, f(c.metalD, 2)]] as [string, string][] : []),
      ['Spent liquor goes to', c.to === 'pls' ? 'PLS (back to extraction)' : 'Bleed / leach circuit'],
    ])}</div><div><h3>Results</h3>${kv([
      ...(b.size.ok ? [['Theoretical stages', f(b.size.ideal, 2)], [`Stages at ${c.eff}% efficiency`, f(b.size.stages, 2)]] as [string, string][] : []), ['Stages to install', String(c.stages)], ['Maximum O/A (pinch)', f(b.size.oaMax, 2)],
      ['Liquor flow', `${f(b.liquorFlow, 2)} m³/h`], ['Aqueous to extraction', `${f(scrub.aqFlow, 1)} m³/h`], ['Metal grade to extraction', `${f(scrub.feedAq, 3)} g/L`],
      ['Metal on organic out', `${f(b.metalOrg, 3)} g/L`], [b.metalOutTd < 0 ? 'Metal loaded from liquor' : 'Metal leaving with liquor', `${f(Math.abs(b.metalOutTd), 3)} t/d`],
    ])}</div></div>
<h3>Impurities on the organic</h3><table class="grid"><thead><tr><th>Metal</th>${isScrub ? '<th>D (org/aq)</th>' : ''}<th>Co-extracted, in mg/L</th><th>Total before mg/L</th><th>Total after mg/L</th><th>Removed</th><th>Leaving kg/d</th></tr></thead><tbody>${b.rows.map((r, j) => `<tr><td>${esc(r.name || '—')}</td>${isScrub ? `<td>${f(c.imps[j].D, 3)}</td>` : ''}<td>${f(c.imps[j].org * 1000, 2)}</td><td>${f(r.before * 1000, 2)}</td><td>${f(r.after * 1000, 2)}</td><td>${isFinite(r.removal) ? `${f(r.removal, 1)}%` : '—'}</td><td>${f(r.toStripKgd, 2)}</td></tr>`).join('')}</tbody></table>
<p class="cap">Totals are co-extracted metal plus metal in the entrained droplets, per litre of organic${c.size === 'target' ? `, with ${c.stages} whole stage${c.stages > 1 ? 's' : ''} installed` : ''}.</p>
${b.size.ok && svg ? `<div class="fig">${svg}</div><p class="cap">Figure ${++figure}. ${name} McCabe-Thiele diagram for ${esc(keyName)} at ${c.eff}% stage efficiency. Stage 1 is the loaded-organic end.</p><h3>Stage balance for ${esc(keyName)} (mg/L)</h3>${stageTable(b.size.rows)}` : ''}`
  }
  const stripSection = (x: StripRun, i: number) => {
    const { c, res } = x, name = strips.length > 1 ? `Strip ${i + 1}` : 'Stripping', svg = o.svg(`[data-strip="${i}"]`)
    const d = x.pay ? 3 : 5
    return `<h2>${++section}. ${name}${i ? ` (${esc(x.metal)})` : ''}</h2>
<div class="two"><div><h3>Inputs</h3>${kv([
      [i ? `${x.metal} on organic in` : scrubOn ? 'Loaded organic (after scrub / wash)' : 'Loaded organic (from extraction)', `${f(x.loaded, d)} g/L`], [i ? 'Fresh strip liquor' : 'Spent electrolyte', `${f(c.spent, x.pay ? 2 : 4)} g/L`], [i ? 'Loaded strip liquor' : 'Advance electrolyte', `${f(c.advance, x.pay ? 2 : 4)} g/L`], ['Strip O/A', f(c.oa, 3)], ['Stage efficiency', `${c.eff}%`], ['Strip isotherm', esc(c.model.kind === 'linear' && i ? `Linear: D = ${+c.model.D.toPrecision(4)}` : modelText(c.model, c.iso))],
    ])}</div><div><h3>Results</h3>${kv([
      ['Theoretical stages', x.ideal.ok ? f(x.ideal.stages, 2) : '—'], [`Stages at ${c.eff}% efficiency`, res.ok ? f(res.stages, 2) : '—'], ['Stages to install', res.ok ? String(res.wholeStages) : '—'],
      ['Stripped organic', `${f(res.stripped, d)} g/L`], ['Stripping', `${f(res.stripPct, 1)}%`], [i ? 'Strip liquor flow' : 'Electrolyte flow', `${f(x.flow, 0)} m³/h`],
      [i ? `${x.metal} to strip liquor` : 'Metal to tankhouse', x.pay ? `${f((x.flow * (c.advance - c.spent) * 24) / 1000, 2)} t/d` : `${f(x.flow * (c.advance - c.spent) * 24, 2)} kg/d`],
    ])}</div></div>
${svg ? `<div class="fig">${svg}</div><p class="cap">Figure ${++figure}. ${name} McCabe-Thiele diagram at ${c.eff}% stage efficiency. Stage 1 is the loaded-organic / ${i ? 'loaded-liquor' : 'advance-electrolyte'} end.</p>` : ''}
<div class="two"><div><h3>Stage balance (g/L)</h3>${res.rows.length ? stageTable(res.rows) : '<p class="note">—</p>'}</div>${c.model.kind === 'points' || !i ? `<div><h3>Strip isotherm test points</h3>${isoTable(c.iso)}</div>` : ''}</div>`
  }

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
${scrubOn ? `<div class="c hi"><small>Scrub / wash stages</small><b>${banks.map((b) => b.s.stages).join(' + ')}</b></div>
<div class="c"><small>Scrub / wash liquor</small><b>${f(banks.reduce((a, b) => a + b.liquorFlow, 0), 1)} m³/h</b></div>
<div class="c"><small>Organic to strip</small><b>${f(scrub.metalOrg, 2)} g/L</b></div>
<div class="c"><small>Impurities to strip</small><b>${f(banks[banks.length - 1].rows.reduce((a, r) => a + r.toStripKgd, 0), 1)} kg/d</b></div>` : ''}
${k.strip ? `<div class="c hi"><small>Strip stages to install</small><b>${strips.map((x) => (x.res.ok ? x.res.wholeStages : '—')).join(' + ')}</b></div>
<div class="c"><small>Stripping</small><b>${f(strip.stripPct, 1)}%</b></div>
<div class="c"><small>Stripped organic</small><b>${f(o.finalOrg, 2)} g/L</b></div>
<div class="c"><small>Electrolyte flow</small><b>${f(strips[0].flow, 0)} m³/h</b></div>` : ''}
</div>
<p class="note">${esc(metalName)} solvent extraction with ${esc(k.extractant || 'the extractant tested')}. ${ext.ok ? `A PLS of ${f(k.feed, 2)} g/L${scrubOn && recycle ? ` (${f(scrub.feedAq, 2)} g/L after mixing with recycled scrub liquor)` : ''} is extracted to a ${f(k.raff, 2)} g/L raffinate at O/A ${f(k.oa, 2)} (${f(k.oa / o.oaMin, 2)} × the minimum O/A of ${f(o.oaMin, 3)}), which needs ${f(ideal.stages, 2)} theoretical stages, or ${ext.wholeStages} mixer-settlers at ${k.eff}% stage efficiency.` : 'The extraction case does not solve with these inputs; see the issues below.'}${scrubOn ? ` Before stripping, the loaded organic passes ${banks.map((b, i) => `${bankName(b.s, i, banks.length).toLowerCase()} (${b.s.stages} stage${b.s.stages > 1 ? 's' : ''} at O/A ${f(b.s.oa, 1)})`).join(', then ')}.` : ''}${k.strip && strip.ok ? ` Stripping to a ${f(k.advance, 1)} g/L advance electrolyte from ${f(k.spent, 1)} g/L spent at strip O/A ${f(k.soa, 2)} needs ${strip.wholeStages} stage${strip.wholeStages > 1 ? 's' : ''} and leaves ${f(strip.stripped, 2)} g/L on the stripped organic.` : ''}${k.strip && strips.length > 1 ? ` ${strips.slice(1).map((x, i) => `Strip ${i + 2} takes ${esc(x.metal)}${x.res.ok ? ` in ${x.res.wholeStages} stage${x.res.wholeStages > 1 ? 's' : ''}` : ', which does not solve'}.`).join(' ')}` : ''}</p>
${svgCircuit ? `<div class="fig">${svgCircuit}</div><p class="cap">Circuit with the whole stages to install. Yellow: organic. Blue: aqueous.</p>` : ''}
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

${banks.map(scrubSection).join('\n')}
${k.strip ? strips.map(stripSection).join('\n') : ''}

<h2>${++section}. Method and assumptions</h2>
<ul class="note">
<li>Counter-current mixer-settlers, solved graphically by McCabe-Thiele. Isotherms are either interpolated linearly between the test points (held flat beyond the last point) or drawn from a fitted Langmuir, Freundlich or linear model, as stated in the inputs. Models are fitted by linearised least squares; R² is on organic loading.</li>
<li>Extraction operating line: organic = barren + (aqueous − raffinate) / (O/A). Stripping operating line: organic = stripped + (aqueous − spent) / (strip O/A).</li>
<li>Stage efficiency is a Murphree efficiency on the phase losing metal (aqueous in extraction, organic in stripping); the steps stop short of the isotherm by that fraction.</li>
<li>Minimum O/A is the O/A at which the extraction operating line first touches the isotherm. ${scrubOn ? 'Organic losses and degradation are' : 'Entrainment, wash stages, aqueous recycle and organic degradation are'} not included.</li>${scrubOn ? `
<li>Scrub and wash: counter-current stages with ideal dilution of the entrained PLS droplets, at the stage efficiency given. A scrub also uses a constant distribution ratio D for each metal; a wash leaves co-extracted metals on the organic. The number of stages is stepped off between the equilibrium line and the operating line, as in stripping. Entrainment is the same leaving every stage. Entrained pay metal is left out of the metal balance, and build-up of impurities through the liquor recycle is not modelled.</li>` : ''}${k.strip && strips.length > 1 ? `
<li>Strips in series each take one metal; the other metals are assumed to stay on the organic through that strip.</li>` : ''}
<li>These are screening estimates for sizing and test planning. Confirm stage counts, kinetics and phase disengagement with continuous pilot runs.</li>
</ul>
${k.notes ? `<h3>Notes</h3><p class="note">${esc(k.notes).replace(/\n/g, '<br>')}</p>` : ''}
<footer><span>Generated with HydroCore · hydrometinsight.com/hydrocore</span><span>${date}</span></footer>
</div></body></html>`
}
