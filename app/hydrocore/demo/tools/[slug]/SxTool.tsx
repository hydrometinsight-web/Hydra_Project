'use client'

import { useMemo, useRef } from 'react'
import { useCalc, useSaved } from '../../calc/store'
import { isoOrg, isoAq, type IsoPoint } from '@/lib/hydrocore/calcs'
import { extractionStages, solveFront, testsFrom, payPoints, testOrg, dPoints, EXAMPLE_TESTS, type ExtTests, type SxFront, type Impurity, stripStages, minOA, oaSweep, effectiveIso, impModel, r2, DEFAULT_MODEL, fillScrub, reagentText, hasStrength, DEFAULT_SCRUB, DEFAULT_STRIP2, type ScrubCase, type ScrubChain, type StripCase, type StageRow, type IsoModel } from '@/lib/hydrocore/sx'
import { Num, Big, Pick, card, fmt, fmtS, EXAMPLE_ISO } from './Tools'
import { toolVersion } from '@/lib/hydrocore/tools'
import IsoTable from './IsoTable'
import TestTable, { countText } from './TestTable'
import DataPopup from './DataPopup'
import ScrubSection, { bankName, addButton, MAX_BANKS } from './ScrubSection'
import SxCircuit, { type CircuitBank } from './SxCircuit'

/** Example strip isotherm (copper, high-acid spent electrolyte). Replace with your own strip test data. */
const EXAMPLE_STRIP: IsoPoint[] = [
  { aq: 30, org: 0.4 }, { aq: 35, org: 0.6 }, { aq: 40, org: 0.9 }, { aq: 45, org: 1.3 }, { aq: 50, org: 1.9 }, { aq: 55, org: 2.7 },
]

type Case = {
  project: string; caseName: string; author: string; metal: string; extractant: string; notes: string
  /** Isotherm points of the pay metal. With `tests` they are worked out from its columns. */
  iso: IsoPoint[]; tests?: ExtTests; feed: number; raff: number; oa: number; barren: number; eff: number; flow: number; avail: number
  strip: boolean; stripTests?: ExtTests; stripIso: IsoPoint[]; spent: number; advance: number; soa: number; seff: number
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
const modelText = (m: IsoModel, pts: IsoPoint[], unit = 'g/L') => m.kind === 'points' ? 'Test points, linear interpolation' : m.kind === 'langmuir' ? `Langmuir: qmax = ${+m.qmax.toPrecision(4)} ${unit}, K = ${+m.K.toPrecision(4)} L/${unit.split('/')[0]} (R² ${r2(pts, m).toFixed(3)})` : m.kind === 'freundlich' ? `Freundlich: Kf = ${+m.Kf.toPrecision(4)}, n = ${+m.n.toPrecision(4)} (R² ${r2(pts, m).toFixed(3)})` : `Linear: D = ${+m.D.toPrecision(4)} (R² ${r2(pts, m).toFixed(3)})`
const METAL_OPTS: [string, string][] = [['Cu', 'Copper'], ['Zn', 'Zinc'], ['Ni', 'Nickel'], ['Co', 'Cobalt'], ['U', 'Uranium'], ['REE', 'Rare earths'], ['Other', 'Other']]

/* ---------------- charts ---------------- */

type Theme = 'screen' | 'print'
const TH = {
  screen: { grid: '#1f2b45', axis: '#475569', tick: '#94a3b8', label: '#cbd5e1', step: '#ffffff', iso: '#93D419', op: '#38bdf8', bg: 'none', dot: '#0b1220' },
  print: { grid: '#e5e7eb', axis: '#6b7280', tick: '#4b5563', label: '#111827', step: '#111827', iso: '#4d7c0f', op: '#0369a1', bg: '#ffffff', dot: '#ffffff' },
}
const niceStep = (max: number) => { const raw = max / 6; const p = Math.pow(10, Math.floor(Math.log10(raw))); const m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p }
const ticksFrom = (min: number, max: number) => { const s = niceStep(max - min); const out: number[] = []; for (let v = Math.ceil(min / s) * s; v <= max + 1e-9; v += s) out.push(+v.toFixed(6)); return out }

/** Moves the end of the staircase from the target to where the last whole step lands on the equilibrium line. */
const fullSteps = (path: IsoPoint[], tail?: IsoPoint) => (tail && path.length ? [...path.slice(0, -1), tail] : path)

/** Line the steps land on when stages are below 100% efficient. */
const pseudoLine = (from: IsoPoint, to: IsoPoint, eff: number, eq: (p: IsoPoint) => IsoPoint) =>
  Array.from({ length: 61 }, (_, i) => {
    const p = { aq: from.aq + ((to.aq - from.aq) * i) / 60, org: from.org + ((to.org - from.org) * i) / 60 }, e = eq(p)
    return { aq: p.aq + eff * (e.aq - p.aq), org: p.org + eff * (e.org - p.org) }
  }).filter((p) => isFinite(p.aq) && isFinite(p.org))

function McCabe({ title, iso, dots, op, path, tail, eff, pseudo = [], xMin = 0, xMax, yMax, theme, labelSide = 'left', unit = 'g/L' }: {
  title: string; iso: IsoPoint[]; dots: IsoPoint[]; op: [IsoPoint, IsoPoint]; path: IsoPoint[]; tail?: IsoPoint; eff: number; pseudo?: IsoPoint[]; xMin?: number; xMax: number; yMax: number; theme: Theme; labelSide?: 'left' | 'inside' | 'right'; unit?: string
}) {
  const c = TH[theme]
  const W = 620, H = 396, L = 56, B = 44, T = 34, R = 16
  const sx = (v: number) => L + ((v - xMin) / (xMax - xMin)) * (W - L - R)
  const sy = (v: number) => H - B - (v / yMax) * (H - B - T)
  const draw = (pts: IsoPoint[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.aq).toFixed(1)} ${sy(p.org).toFixed(1)}`).join('')
  // Every test point in range is a node of the curve, and the curve stops where it leaves the top of the chart
  const xs = [...Array.from({ length: 100 }, (_, i) => xMin + ((xMax - xMin) * i) / 99), ...iso.map((p) => p.aq).filter((a) => a > xMin && a < xMax)].sort((a, b) => a - b)
  const curve: IsoPoint[] = []
  if (iso.length) for (const aq of xs) {
    const org = isoOrg(iso, aq)
    if (org > yMax) { const l = curve[curve.length - 1]; if (l && org > l.org) curve.push({ aq: l.aq + ((aq - l.aq) * (yMax - l.org)) / (org - l.org), org: yMax }); break }
    curve.push({ aq, org })
  }
  const steps = fullSteps(path, tail), end = path[path.length - 1]
  const short = tail && end && Math.abs(sx(tail.aq) - sx(end.aq)) + Math.abs(sy(tail.org) - sy(end.org)) > 3
  // stage numbers at the corners that touch the (pseudo) equilibrium line: every second point from index 1
  const corners = steps.filter((_, i) => i % 2 === 1)
  const fmtT = (v: number) => (Math.abs(v) >= 10 ? String(Math.round(v)) : String(+v.toPrecision(3)))
  const dashed = eff < 0.995 && pseudo.length > 1
  const legend: { text: string; mark: 'line' | 'dash' | 'dot' | 'target' }[] = [
    ...(dots.length ? [{ text: 'Test data', mark: 'dot' as const }] : []), { text: 'Isotherm', mark: 'line' },
    ...(dashed ? [{ text: `At ${+(eff * 100).toFixed(1)}% efficiency`, mark: 'dash' as const }] : []), ...(short ? [{ text: 'Target', mark: 'target' as const }] : []),
  ]
  let lx = L
  const placed = [...legend.map((l) => ({ ...l, color: l.mark === 'target' ? c.tick : c.iso })), { text: 'Operating line', mark: 'line' as const, color: c.op }].map((l) => { const at = lx; lx += 24 + l.text.length * 6 + 18; return { ...l, at } })
  return (
    <svg role="img" aria-label={title} viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto max-h-[62vh] w-full" xmlns="http://www.w3.org/2000/svg" style={{ background: c.bg }}>
      <g fontSize="11" fill={c.label} fontFamily="Inter, Arial, sans-serif">
        {placed.map((l) => (
          <g key={l.text}>
            {l.mark === 'dot' ? <circle cx={l.at + 9} cy={13} r="3.5" fill={c.dot} stroke={l.color} strokeWidth="2" /> : <line x1={l.at} x2={l.at + 18} y1={13} y2={13} stroke={l.color} strokeWidth={l.mark === 'line' ? 2.5 : 1.5} strokeDasharray={l.mark === 'dash' ? '5 3' : l.mark === 'target' ? '2 3' : undefined} />}
            <text x={l.at + 24} y={17}>{l.text}</text>
          </g>
        ))}
      </g>
      {ticksFrom(0, yMax).map((v) => <g key={`y${v}`}><line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke={c.grid} /><text x={L - 8} y={sy(v) + 4} textAnchor="end" fontSize="11" fill={c.tick} fontFamily="ui-monospace, Menlo, monospace">{fmtT(v)}</text></g>)}
      {ticksFrom(xMin, xMax).map((v) => <text key={`x${v}`} x={sx(v)} y={H - B + 18} textAnchor="middle" fontSize="11" fill={c.tick} fontFamily="ui-monospace, Menlo, monospace">{fmtT(v)}</text>)}
      <path d={`M${L} ${T}V${H - B}H${W - R}`} stroke={c.axis} fill="none" />
      <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" fontSize="12" fill={c.label} fontFamily="Inter, Arial, sans-serif">{`Aqueous, ${unit}`}</text>
      <text x={14} y={(T + H - B) / 2} textAnchor="middle" fontSize="12" fill={c.label} fontFamily="Inter, Arial, sans-serif" transform={`rotate(-90 14 ${(T + H - B) / 2})`}>{`Organic, ${unit}`}</text>
      <path d={draw(curve)} stroke={c.iso} strokeWidth="2.5" fill="none" />
      {dashed && <path d={draw(pseudo.filter((p) => p.org <= yMax && p.aq >= xMin && p.aq <= xMax))} stroke={c.iso} strokeWidth="1.5" strokeDasharray="5 3" fill="none" />}
      {dots.filter((p) => p.aq >= xMin && p.aq <= xMax && p.org <= yMax).map((p, i) => <circle key={i} cx={sx(p.aq)} cy={sy(p.org)} r="3.5" fill={c.dot} stroke={c.iso} strokeWidth="2" />)}
      <line x1={sx(op[0].aq)} y1={sy(op[0].org)} x2={sx(op[1].aq)} y2={sy(op[1].org)} stroke={c.op} strokeWidth="2.5" />
      {short && <path d={draw([op[0], end])} stroke={c.tick} strokeWidth="1.5" strokeDasharray="2 3" fill="none" />}
      {steps.length > 0 && <path d={draw(steps)} stroke={c.step} strokeWidth="1.5" fill="none" />}
      {corners.map((p, i) => <text key={i} x={sx(p.aq) + (labelSide === 'left' ? -6 : 5)} y={sy(p.org) + (labelSide === 'left' ? -6 : labelSide === 'right' ? -4 : 13)} textAnchor={labelSide === 'left' ? 'end' : 'start'} fontSize="11" fontWeight="700" fill={c.step} fontFamily="ui-monospace, Menlo, monospace">{i + 1}</text>)}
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
  const after = data.findIndex((d) => d.oa >= oa), d1 = data[after], d0 = data[after - 1]
  const at = after > 0 ? d0.stages + ((d1.stages - d0.stages) * (oa - d0.oa)) / (d1.oa - d0.oa) : after === 0 && d1.oa - oa < 1e-9 ? d1.stages : 0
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
      {at && <circle cx={sx(oa)} cy={sy(at)} r="5" fill={c.iso} stroke={c.bg === 'none' ? '#0b1220' : '#fff'} strokeWidth="2" />}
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
  const tests = useMemo(() => k.tests ?? testsFrom(k.iso), [k.tests, k.iso])
  const front = useMemo(() => solveFront({
    iso: (feedAq) => effectiveIso(k.iso, k.isoModel, Math.max(k.feed, feedAq)), tests, imps: k.scrub.imps, banks: scrubsIn,
    flow: k.flow, feed: k.feed, raff: k.raff, oa: k.oa, barren: k.barren, eff,
  }), [k.iso, k.isoModel, tests, k.scrub.imps, scrubsIn, k.flow, k.feed, k.raff, k.oa, k.barren, eff])
  const { scrub, ext } = front
  const scrubOn = scrubsIn.length > 0 && scrub.ok
  const nScrub = scrub.banks.length
  const feedAq = scrub.feedAq, toStrip = scrub.metalOrg
  const isoUse = useMemo(() => effectiveIso(k.iso, k.isoModel, Math.max(k.feed, feedAq)), [k.iso, k.isoModel, k.feed, feedAq])
  const ideal = useMemo(() => extractionStages({ pts: isoUse, feedAq, raffAq: k.raff, oa: k.oa, barrenOrg: k.barren, eff: 1 }), [isoUse, feedAq, k.raff, k.oa, k.barren])
  const oaMin = useMemo(() => minOA({ pts: isoUse, feedAq, raffAq: k.raff, barrenOrg: k.barren }), [isoUse, feedAq, k.raff, k.barren])
  const sweep = useMemo(() => oaSweep({ pts: isoUse, feedAq, raffAq: k.raff, oa: k.oa, barrenOrg: k.barren, eff }, oaMin), [isoUse, feedAq, k.raff, k.oa, k.barren, eff, oaMin])
  const orgFlow = scrub.orgFlow
  const strips = useMemo(() => {
    const first: StripCase = { metal: -1, tests: k.stripTests, iso: k.stripIso, model: k.stripModel, spent: k.spent, advance: k.advance, oa: k.soa, eff: k.seff }
    const imps = scrubOn ? scrub.banks[scrub.banks.length - 1].rows.map((x) => ({ name: x.name || 'Impurity', left: x.after })) : []
    return runStrips([first, ...k.moreStrips], toStrip, k.metal, imps, orgFlow)
  }, [k.stripTests, k.stripIso, k.stripModel, k.spent, k.advance, k.soa, k.seff, k.moreStrips, k.metal, toStrip, scrubOn, scrub, orgFlow])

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

  const extChart = (theme: Theme) => <McCabe title="Extraction McCabe-Thiele diagram" theme={theme} iso={isoE} dots={dotsE} op={[{ aq: k.raff, org: k.barren }, { aq: feedAq, org: ext.loaded }]} path={ext.path} tail={ext.tail} eff={eff} pseudo={pseudoLine({ aq: k.raff, org: k.barren }, { aq: feedAq, org: ext.loaded }, eff, (p) => ({ aq: isoE.length ? isoAq(isoE, p.org) : NaN, org: p.org }))} xMax={exMax} yMax={eyMax} labelSide="inside" />
  const scrubChart = (i: number, theme: Theme) => {
    const bank = scrub.banks[i], z = bank?.size
    if (!z || !isFinite(z.xOut) || !z.curve.length) return null
    const c = bank.s.imps[Math.min(bank.s.key, bank.s.imps.length - 1)]
    const dots = bank.s.mode === 'scrub' ? [...(c.iso ?? [])].sort((a, b) => a.aq - b.aq) : []
    const xMax = Math.max(z.xOut * 1.12, Math.min(Math.max(0, ...dots.map((p) => p.aq)) * 1.04, z.xOut * 2))
    const from = { aq: 0, org: z.yOut }, to = { aq: z.xOut, org: z.yIn }
    return <McCabe title={`${bankName(bank.s, i, nScrub)} McCabe-Thiele diagram`} theme={theme} iso={z.curve} dots={dots} op={[from, to]} path={z.path} tail={z.tail} eff={bank.s.eff / 100} pseudo={pseudoLine(from, to, bank.s.eff / 100, (p) => ({ aq: p.aq, org: isoOrg(z.curve, p.aq) }))} xMax={xMax} yMax={z.yIn * 1.12} labelSide="right" unit="mg/L" />
  }
  const sweepChart = (theme: Theme) => <Sweep data={sweep} oa={k.oa} oaMin={oaMin} theme={theme} />

  const q = (flow: number) => `${fmtS(flow, flow < 10 ? 1 : 0)} m³/h`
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
  // The pay-metal points and the metals of the scrub are kept in step with the test table
  const setTests = (t: ExtTests, imps: Impurity[]) => setK((c) => ({ ...c, tests: t, iso: payPoints(t), scrub: { ...fillScrub(c.scrub), imps, key: Math.min(fillScrub(c.scrub).key, imps.length - 1) } }))
  const payName = k.metal === 'Other' ? 'Metal' : k.metal
  const setStrip = (i: number, v: StripCase) => (i ? set('moreStrips', k.moreStrips.map((x, j) => (j === i - 1 ? v : x))) : setK((c) => ({ ...c, stripTests: v.tests, stripIso: v.iso, stripModel: v.model, spent: v.spent, advance: v.advance, soa: v.oa, seff: v.eff })))

  // hidden print-theme charts, serialised into the report
  const printRef = useRef<HTMLDivElement>(null)
  const svgOf = (sel: string) => printRef.current?.querySelector(`${sel} svg`)?.outerHTML ?? ''
  const report = () => buildReport({ front, tests, payName, k, ext, ideal, strips, oaMin, maxLoad, orgFlow, metalTd, metalTy, barrenMismatch, finalOrg, scrub, scrubOn, recovery, svg: svgOf })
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
          <p className="mt-1 text-xs text-slate-400">Project, name and author are taken from Project details.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openReport} className="h-10 rounded-lg bg-[#93D419] px-4 text-sm font-bold text-[#0b1220] hover:brightness-110">Report (print / PDF)</button>
          <button type="button" onClick={() => download(`${fileBase(k)}.html`, report(), 'text/html')} className="h-10 rounded-lg border border-[#1f2b45] px-3 text-sm font-semibold text-slate-200 hover:bg-white/5">HTML</button>
          <button type="button" onClick={() => download(`${fileBase(k)}.csv`, buildCsv(k, ext, strips, scrubOn ? scrub : null, front, tests, payName), 'text/csv')} className="h-10 rounded-lg border border-[#1f2b45] px-3 text-sm font-semibold text-slate-200 hover:bg-white/5">CSV</button>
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
          <IsoTable title="Extraction tests" pts={k.iso} onChange={() => {}} onReset={() => {}} model={k.isoModel} onModel={(m) => set('isoModel', m)} hint={`This curve is for ${payName}, which sizes the stages. The other metals take their D from the same tests.`}
            data={<DataPopup title="Extraction tests" empty={!k.iso.length} summary={countText(tests.rows.length, [[payName, k.iso.length], ...k.scrub.imps.map((c): [string, number] => [c.name, dPoints(tests, c.ext).length])])}>
              <TestTable pay={payName} tests={tests} imps={k.scrub.imps} intro={`One row per shake-out test. ${payName} sizes the stages; the other metals follow it onto the organic and arrive at the scrub.`} start="solution, fresh organic"
                plant={{ feed: k.feed, barren: k.barren, onFeed: (v) => set('feed', v), onBarren: (v) => set('barren', v) }} onChange={setTests} onRemoveMetal={(j) => setFirstScrub({ ...k.scrub, imps: k.scrub.imps.filter((_, q) => q !== j) })}
                onExample={() => { setTests(EXAMPLE_TESTS.tests, EXAMPLE_TESTS.metals.map((m) => ({ ...m, org: 0 }))); return 'Example loaded: copper with iron and manganese. Not design data.' }} />
            </DataPopup>} />
        </div>
        <div className="flex flex-col gap-5 min-[1800px]:grid min-[1800px]:grid-cols-2 min-[1800px]:items-start">
          <div className="contents min-[1800px]:flex min-[1800px]:flex-col min-[1800px]:gap-5">
          <section className={`${card} order-1`}>
            <h2 className="mb-2 text-sm font-bold">Extraction · McCabe-Thiele</h2>
            {extChart('screen')}
            <p className="mt-1 text-[11px] text-slate-500">Steps drawn at {k.eff}% stage efficiency{k.eff < 99.5 ? ', so they land on the dashed line short of the isotherm' : ''}. Stage 1 is the PLS / loaded-organic end. The last step runs to its full length; the dotted line marks the target raffinate.</p>
          </section>
          {ext.ok && <div className="order-2"><AllMetals pay={payName} front={front} k={k} orgFlow={orgFlow} isoE={isoE} /></div>}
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
                <Big label="Organic flow" value={fmtS(orgFlow, 0)} unit="m³/h" />
                <Big label="Metal recovered" value={fmtS(metalTd, 1)} unit="t/d" />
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
      <ScrubSection linked={k.scrub.imps.map((c) => dPoints(tests, c.ext).length > 0)} first={k.scrub} more={k.moreScrubs} onFirst={setFirstScrub} onMore={(v) => set('moreScrubs', v)} chain={scrub} metal={k.metal === 'Other' ? 'Metal' : k.metal} extOk={ext.ok} loaded={ext.loaded} totalStages={k.strip ? totalStages : ext.ok && scrub.ok ? ext.wholeStages + scrub.banks.reduce((a, b) => a + b.s.stages, 0) : NaN} chart={(i) => scrubChart(i, 'screen')}
        stageTable={(i) => { const b = scrub.banks[i]; return b && <StageTable title={`${bankName(b.s, i, nScrub)} stage balance`} rows={b.size.rows} note={`${b.s.imps[Math.min(b.s.key, b.s.imps.length - 1)]?.name || 'Impurity'}, mg/L${b.s.size === 'target' ? ', at the removal target' : ''}. Flows run counter-current.`} /> }} />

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
  return <McCabe title="Stripping McCabe-Thiele diagram" theme={theme} iso={times(x.iso, m)} dots={times(dots, m)} op={[{ aq: c.spent * m, org: res.stripped * m }, { aq: c.advance * m, org: loaded * m }]} path={times(res.path, m)} tail={res.tail && times([res.tail], m)[0]} eff={c.eff / 100} pseudo={times(pseudoLine({ aq: c.spent, org: res.stripped }, { aq: c.advance, org: loaded }, c.eff / 100, (p) => ({ aq: p.aq, org: x.iso.length ? isoOrg(x.iso, p.aq) : NaN })), m)} xMin={xMin * m} xMax={xMax * m} yMax={yMax * m} labelSide="left" unit={x.pay ? 'g/L' : 'mg/L'} />
}

function StripBank({ i, n, x, payName, imps, impsLeft, from, totalStages, onChange, onRemove, mismatch }: { i: number; n: number; x: StripRun; payName: string; imps: string[]; impsLeft: number[]; from: string; totalStages: number; onChange: (v: StripCase) => void; onRemove?: () => void; mismatch: { barren: number; use: () => void } | null }) {
  const { c, res, ideal, flow } = x
  const set = <K extends keyof StripCase>(key: K, v: StripCase[K]) => onChange({ ...c, [key]: v })
  const name = n > 1 ? `Strip ${i + 1}` : 'Stripping', st = c.tests ?? testsFrom(c.iso, 'org')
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
        <IsoTable title={n > 1 ? `${name} tests` : 'Strip tests'} pts={c.iso} onChange={() => {}} onReset={() => {}} model={c.model} onModel={(v) => set('model', v)} hint={`Organic left in equilibrium with each strip liquor.`}
          data={<DataPopup title={n > 1 ? `${name} tests` : 'Strip tests'} empty={!c.iso.length} summary={countText(st.rows.length, [[x.metal, c.iso.length]])}>
            <TestTable fixed pay={x.metal} tests={st} imps={[]} intro={`One row per strip test: ${x.metal} in the liquor and what is left on the organic after contact.`} start="liquor, loaded organic" onChange={(t) => onChange({ ...c, tests: t, iso: payPoints(t) })}
              onExample={() => { const e = i ? DEFAULT_STRIP2.iso : EXAMPLE_STRIP; onChange({ ...c, tests: testsFrom(e, 'org'), iso: e }); return 'Example loaded. Not design data.' }} />
          </DataPopup>} />
      </div>
      <div className="flex flex-col gap-5 min-[1800px]:grid min-[1800px]:grid-cols-2 min-[1800px]:items-start">
        <div className="contents min-[1800px]:flex min-[1800px]:flex-col min-[1800px]:gap-5">
          <section className={card}>
            <h2 className="mb-2 text-sm font-bold">{name} · McCabe-Thiele{i ? ` for ${x.metal}` : ''}</h2>
            <StripChart x={x} theme="screen" />
            <p className="mt-1 text-[11px] text-slate-500">Stage 1 is the loaded-organic / {i ? 'loaded-liquor' : 'advance-electrolyte'} end. The last step runs to its full length; the dotted line marks the stripped organic from the metal balance.</p>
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
                <Big label={i ? 'Strip liquor flow' : 'Electrolyte flow'} value={fmtS(flow, 0)} unit="m³/h" />
                <Big label={i ? `${x.metal} to strip liquor` : 'Metal to tankhouse'} value={fmtS((flow * (c.advance - c.spent) * 24) / (x.pay ? 1000 : 1), x.pay && !i ? 1 : 2)} unit={x.pay ? 't/d' : 'kg/d'} />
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

/** What every metal does in extraction: from the plant PLS to raffinate and loaded organic. */
function AllMetals({ pay, front, k, orgFlow, isoE }: { pay: string; front: SxFront; k: Case; orgFlow: number; isoE: IsoPoint[] }) {
  const { ext, scrub, co } = front, imps = k.scrub.imps
  const known = imps.map((c, j) => ({ c, r: co[j] })).filter((x) => x.r && x.r.feed > 0), noPls = imps.filter((c, j) => co[j] && !(co[j]!.feed > 0)).map((c) => c.name || 'a metal'), missing = imps.filter((c, j) => !co[j] && c.name && (c.pls > 0 || c.org > 0)).map((c) => c.name)
  // Separation factor where the loaded organic leaves
  const first = ext.rows[0], dPay = first ? first.orgOut / isoAq(isoE, first.orgOut) : NaN
  const mg = (v: number) => `${fmt(v * 1000, v * 1000 < 10 ? 2 : 1)} mg/L`, td = 'py-1.5 pl-3 text-right'
  const out = known.filter((x) => x.r!.outside).map((x) => x.c.name || 'a metal')
  return (
    <section className={card} aria-label="All metals in extraction">
      <h2 className="mb-2 text-sm font-bold">Extraction · all metals</h2>
      <div className="overflow-x-auto">
        <table className="w-full font-mono text-xs">
          <thead><tr className="text-right font-sans text-slate-400"><th className="py-1 text-left font-semibold">Metal</th><th className="py-1 pl-3 font-semibold">Feed</th><th className="py-1 pl-3 font-semibold">Raffinate</th><th className="py-1 pl-3 font-semibold">Loaded organic</th><th className="py-1 pl-3 font-semibold">Extracted</th><th className="py-1 pl-3 font-semibold">On organic</th><th className="py-1 pl-3 font-semibold" title={`Distribution ratio of ${pay} over that of the metal, at stage 1`}>β {pay}/metal</th></tr></thead>
          <tbody>
            <tr className="border-t border-[#1f2b45] font-bold text-[#93D419]"><td className="py-1.5 font-sans">{pay}</td><td className={td}>{fmt(scrub.feedAq, 2)} g/L</td><td className={td}>{fmt(k.raff, 2)} g/L</td><td className={td}>{fmt(ext.loaded, 2)} g/L</td><td className={td}>{fmt((1 - k.raff / scrub.feedAq) * 100, 1)}%</td><td className={td}>{fmtS(orgFlow * ext.loaded * 0.024, 1)} t/d</td><td className={td}>–</td></tr>
            {known.map(({ c, r }, j) => <tr key={j} className="border-t border-[#1f2b45] text-slate-200"><td className="py-1.5 font-sans font-semibold">{c.name || '—'}</td><td className={td}>{mg(r!.feed)}</td><td className={td}>{mg(r!.raff)}</td><td className={`${td} font-bold`}>{mg(r!.loaded)}</td><td className={td}>{isFinite(r!.extraction) ? `${fmt(r!.extraction, 2)}%` : '—'}</td><td className={td}>{fmtS(orgFlow * r!.loaded * 24, 1)} kg/d</td><td className={td}>{r!.stages[0].D > 0 ? fmtS(dPay / r!.stages[0].D, 0) : '—'}</td></tr>)}
          </tbody>
        </table>
      </div>
      {known.length > 0
        ? <p className="mt-2 text-[11px] text-slate-400">{ext.wholeStages} stages at {k.eff}% efficiency. Each metal takes its distribution ratio from the tests at the {pay} loading of the stage, because {pay} crowds the others off the organic.{k.scrub.mode !== 'off' ? ' These loadings go to the scrub.' : ''}</p>
        : <p className="mt-2 text-xs text-slate-400">Fill in the other metals in the tests above to see how much of each one loads.</p>}
      {noPls.length > 0 && <p className="mt-2 text-xs text-amber-200">⚠ Enter {noPls.join(', ')} in the plant PLS, first row of the tests, to see what loads.</p>}
      {missing.length > 0 && known.length > 0 && <p className="mt-2 text-xs text-slate-400">No tests yet for {missing.join(', ')}.</p>}
      {out.length > 0 && <p className="mt-2 text-xs text-amber-200">⚠ The {pay} loading of some stages is outside the tests for {out.join(', ')}; the nearest test is used there. Add tests between {fmt(Math.min(...ext.rows.map((r) => r.orgOut)), 1)} and {fmt(ext.loaded, 1)} g/L {pay} on the organic.</p>}
      {!front.settled && <p className="mt-2 text-xs text-amber-200">⚠ The recycle of scrub liquor to the PLS does not settle: the stage counts jump between two values. Set the scrub stages by hand, or bleed the liquor.</p>}
      {known.length > 0 && (
        <details className="mt-3 border-t border-[#1f2b45] pt-3">
          <summary className="cursor-pointer text-xs font-semibold text-slate-300 hover:text-white">Stage by stage</summary>
          <div className="mt-2 overflow-x-auto"><table className="w-full font-mono text-xs">
            <thead><tr className="text-right font-sans text-slate-400"><th className="py-1 text-left font-semibold">Stage</th><th className="py-1 pl-3 font-semibold">{pay} on organic</th>{known.map(({ c }, j) => [<th key={`${j}a`} className="py-1 pl-3 font-semibold">{c.name} aqueous</th>, <th key={`${j}o`} className="py-1 pl-3 font-semibold">{c.name} organic</th>, <th key={`${j}d`} className="py-1 pl-3 font-semibold">D {c.name}</th>])}</tr></thead>
            <tbody>{ext.rows.map((s, n) => <tr key={s.n} className="border-t border-[#1f2b45] text-slate-200"><td className="py-1.5">{s.n}</td><td className={td}>{fmt(s.orgOut, 2)} g/L</td>{known.map(({ r }, j) => { const q = r!.stages[n]; return [<td key={`${j}a`} className={td}>{mg(q.aqOut)}</td>, <td key={`${j}o`} className={td}>{mg(q.orgOut)}</td>, <td key={`${j}d`} className={td}>{+q.D.toPrecision(3)}</td>] })}</tr>)}</tbody>
          </table></div>
        </details>
      )}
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

function buildCsv(k: Case, ext: ReturnType<typeof extractionStages>, strips: StripRun[], scrub: ScrubChain | null, front: SxFront, tests: ExtTests, payName: string) {
  const L: (string | number)[][] = [[`HydroCore SX staging v${toolVersion('sx-staging')}`, k.project, k.caseName], [], ['Extraction stage', 'Aq in g/L', 'Aq out g/L', 'Org in g/L', 'Org out g/L']]
  ext.rows.forEach((r) => L.push([r.n, r.aqIn, r.aqOut, r.orgIn, r.orgOut]))
  if (front.co.some(Boolean)) {
    L.push([], ['Co-extracted metal', 'Feed mg/L', 'Raffinate mg/L', 'Loaded organic mg/L', 'Extracted %'])
    k.scrub.imps.forEach((c, j) => { const r = front.co[j]; if (r) L.push([c.name, r.feed * 1000, r.raff * 1000, r.loaded * 1000, isFinite(r.extraction) ? r.extraction : '']) })
    const got = k.scrub.imps.filter((c) => c.ext), val = (v: number | null | undefined, m = 1) => (v == null || !isFinite(v) || v < 0 ? '' : v * m)
    L.push([], ['Test', 'O/A', `${payName} aq g/L`, `${payName} org g/L`, ...got.flatMap((c) => [`${c.name} aq mg/L`, `${c.name} org mg/L`])])
    tests.rows.forEach((r, i) => L.push([i + 1, val(r.oa), val(r.aq), val(testOrg(tests, i, tests, r)), ...got.flatMap((c) => [val(c.ext!.rows[i]?.aq, 1000), val(testOrg(tests, i, c.ext!, c.ext!.rows[i]), 1000)])]))
  }
  scrub?.banks.forEach((b, i) => {
    L.push([], [bankName(b.s, i, scrub.banks.length), 'Liquor', 'Stages', 'O/A', 'Liquor m3/h', 'Pay metal on organic out g/L'], ['', reagentText(b.s), b.s.stages, b.s.oa, b.liquorFlow, b.metalOrg])
    L.push(['Impurity', 'Before mg/L org', 'After mg/L org', 'Removed %', 'Leaving kg/d'])
    b.rows.forEach((r) => L.push([r.name, r.before * 1000, r.after * 1000, isFinite(r.removal) ? r.removal : '', r.toStripKgd]))
    if (b.s.mode === 'scrub') b.s.imps.forEach((c) => { if (c.iso?.length) { L.push([], [`${c.name || 'Impurity'} scrub isotherm aq mg/L`, 'org mg/L']); c.iso.forEach((p) => L.push([p.aq, p.org])) } })
  })
  if (k.strip) strips.forEach((x, i) => { L.push([], [i ? `Strip ${i + 1} stage (${x.metal})` : 'Strip stage', 'Aq in g/L', 'Aq out g/L', 'Org in g/L', 'Org out g/L']); x.res.rows.forEach((r) => L.push([r.n, r.aqIn, r.aqOut, r.orgIn, r.orgOut])) })
  L.push([], ['Extraction isotherm aq g/L', 'org g/L']); k.iso.forEach((p) => L.push([p.aq, p.org]))
  if (k.strip) strips.forEach((x, i) => { L.push([], [i ? `Strip ${i + 1} isotherm aq g/L` : 'Strip isotherm aq g/L', 'org g/L']); x.c.iso.forEach((p) => L.push([p.aq, p.org])) })
  return L.map((r) => r.map((v) => (typeof v === 'number' ? +v.toFixed(5) : `"${String(v).replace(/"/g, '""')}"`)).join(',')).join('\n')
}

function buildReport(o: {
  front: SxFront; tests: ExtTests; payName: string
  k: Case; ext: ReturnType<typeof extractionStages>; ideal: ReturnType<typeof extractionStages>; strips: StripRun[]
  oaMin: number; maxLoad: number; orgFlow: number; metalTd: number; metalTy: number; barrenMismatch: boolean; finalOrg: number; scrub: ScrubChain; scrubOn: boolean; recovery: number; svg: (sel: string) => string
}) {
  const { k, ext, ideal, strips, scrub, scrubOn } = o
  const strip = strips[0].res, banks = scrubOn ? scrub.banks : [], recycle = banks.some((b) => b.s.to === 'pls')
  // Sections and figures are numbered as they are written
  let section = 2, figure = 2
  const f = (v: number, d = 2) => esc(fmt(v, d))
  const fs = (v: number, d = 2) => esc(fmtS(v, d))
  const date = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  const metalName = METAL_OPTS.find((m) => m[0] === k.metal)?.[1] ?? k.metal
  const kv = (rows: [string, string][]) => `<table class="kv">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${b}</td></tr>`).join('')}</table>`
  const stageTable = (rows: StageRow[]) => `<table class="grid"><thead><tr><th>Stage</th><th>Aq in</th><th>Aq out</th><th>Org in</th><th>Org out</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.n}</td><td>${f(r.aqIn, 3)}</td><td>${f(r.aqOut, 3)}</td><td>${f(r.orgIn, 3)}</td><td>${f(r.orgOut, 3)}</td></tr>`).join('')}</tbody></table>`
  const isoTable = (pts: IsoPoint[]) => `<table class="grid"><thead><tr><th>#</th><th>Aqueous g/L</th><th>Organic g/L</th></tr></thead><tbody>${[...pts].sort((a, b) => a.aq - b.aq).map((p, i) => `<tr><td>${i + 1}</td><td>${f(p.aq, 3)}</td><td>${f(p.org, 3)}</td></tr>`).join('')}</tbody></table>`
  const issues = [...(ext.ok ? [] : ext.errors), ...ext.warnings, ...scrub.errors, ...(scrubOn ? scrub.banks.flatMap((b) => b.size.warnings) : []), ...(k.strip ? strips.flatMap((x, i) => [...(x.res.ok ? [] : x.res.errors), ...x.res.warnings].map((e) => (i ? `Strip ${i + 1}: ${e}` : e))) : [])]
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
      ['Liquor flow', `${fs(b.liquorFlow, 2)} m³/h`], ['Aqueous to extraction', `${fs(scrub.aqFlow, 1)} m³/h`], ['Metal grade to extraction', `${f(scrub.feedAq, 3)} g/L`],
      ['Metal on organic out', `${f(b.metalOrg, 3)} g/L`], [b.metalOutTd < 0 ? 'Metal loaded from liquor' : 'Metal leaving with liquor', `${fs(Math.abs(b.metalOutTd), 3)} t/d`],
    ])}</div></div>
<h3>Impurities on the organic</h3><table class="grid"><thead><tr><th>Metal</th>${isScrub ? '<th>Equilibrium</th>' : ''}<th>Co-extracted, in mg/L</th><th>Total before mg/L</th><th>Total after mg/L</th><th>Removed</th><th>Leaving kg/d</th></tr></thead><tbody>${b.rows.map((r, j) => `<tr><td>${esc(r.name || '—')}</td>${isScrub ? `<td>${impModel(c.imps[j]).kind === 'linear' ? `D = ${f(c.imps[j].D, 3)}` : { points: 'Test points', langmuir: 'Langmuir', freundlich: 'Freundlich', linear: '' }[impModel(c.imps[j]).kind]}</td>` : ''}<td>${f(c.imps[j].org * 1000, 2)}</td><td>${f(r.before * 1000, 2)}</td><td>${f(r.after * 1000, 2)}</td><td>${isFinite(r.removal) ? `${f(r.removal, 1)}%` : '—'}</td><td>${fs(r.toStripKgd, 2)}</td></tr>`).join('')}</tbody></table>
<p class="cap">Totals are co-extracted metal plus metal in the entrained droplets, per litre of organic${c.size === 'target' ? `, with ${c.stages} whole stage${c.stages > 1 ? 's' : ''} installed` : ''}.</p>
${b.size.ok && svg ? `<div class="fig">${svg}</div><p class="cap">Figure ${++figure}. ${name} McCabe-Thiele diagram for ${esc(keyName)} at ${c.eff}% stage efficiency. Stage 1 is the loaded-organic end.</p><h3>Stage balance for ${esc(keyName)} (mg/L)</h3>${stageTable(b.size.rows)}` : ''}${isScrub ? c.imps.filter((q) => q.iso?.length && impModel(q).kind !== 'linear').map((q) => `<h3>Scrub isotherm for ${esc(q.name || 'impurity')} (mg/L)</h3><p class="note">${esc(modelText(impModel(q), q.iso!, 'mg/L'))}</p>${isoTable(q.iso!).replace(/ g\/L/g, ' mg/L')}`).join('') : ''}`
  }
  const metalsSection = () => {
    const known = k.scrub.imps.map((c, j) => ({ c, r: o.front.co[j] })).filter((x) => x.r)
    if (!known.length) return ''
    const cell = (v: number, m: number) => (isFinite(v) && v >= 0 ? String(+(v * m).toPrecision(4)) : '—')
    return `<h3>Co-extracted metals</h3><table class="grid"><thead><tr><th>Metal</th><th>PLS mg/L</th><th>Feed to extraction mg/L</th><th>Raffinate mg/L</th><th>Loaded organic mg/L</th><th>Extracted</th></tr></thead><tbody>${known.map(({ c, r }) => `<tr><td>${esc(c.name || '—')}</td><td>${f(c.pls * 1000, 1)}</td><td>${f(r!.feed * 1000, 1)}</td><td>${f(r!.raff * 1000, 1)}</td><td>${f(r!.loaded * 1000, 2)}</td><td>${f(r!.extraction, 2)}%</td></tr>`).join('')}</tbody></table>
<h3>Extraction tests</h3><table class="grid"><thead><tr><th>Test</th><th>O/A</th><th>${esc(o.payName)} aq g/L</th><th>org g/L</th>${known.map(({ c }) => `<th>${esc(c.name || '—')} aq mg/L</th><th>org mg/L</th>`).join('')}</tr></thead><tbody>${o.tests.rows.map((r, i) => `<tr><td>${i + 1}</td><td>${r.oa ?? '—'}</td><td>${r.aq === null ? '—' : cell(r.aq, 1)}</td><td>${cell(testOrg(o.tests, i, o.tests, r), 1)}</td>${known.map(({ c }) => { const e = c.ext!, q = e.rows[i]; return `<td>${q?.aq == null ? '—' : cell(q.aq, 1000)}</td><td>${cell(testOrg(o.tests, i, e, q), 1000)}</td>` }).join('')}</tr>`).join('')}</tbody></table>
<p class="cap">${o.tests.by === 'assay' ? 'Organic as analysed; where it was not analysed, from the mass balance of the test.' : 'Organic from the mass balance of each test.'}</p>`
  }
  const stripSection = (x: StripRun, i: number) => {
    const { c, res } = x, name = strips.length > 1 ? `Strip ${i + 1}` : 'Stripping', svg = o.svg(`[data-strip="${i}"]`)
    const d = x.pay ? 3 : 5
    return `<h2>${++section}. ${name}${i ? ` (${esc(x.metal)})` : ''}</h2>
<div class="two"><div><h3>Inputs</h3>${kv([
      [i ? `${x.metal} on organic in` : scrubOn ? 'Loaded organic (after scrub / wash)' : 'Loaded organic (from extraction)', `${f(x.loaded, d)} g/L`], [i ? 'Fresh strip liquor' : 'Spent electrolyte', `${f(c.spent, x.pay ? 2 : 4)} g/L`], [i ? 'Loaded strip liquor' : 'Advance electrolyte', `${f(c.advance, x.pay ? 2 : 4)} g/L`], ['Strip O/A', f(c.oa, 3)], ['Stage efficiency', `${c.eff}%`], ['Strip isotherm', esc(c.model.kind === 'linear' && i ? `Linear: D = ${+c.model.D.toPrecision(4)}` : modelText(c.model, c.iso))],
    ])}</div><div><h3>Results</h3>${kv([
      ['Theoretical stages', x.ideal.ok ? f(x.ideal.stages, 2) : '—'], [`Stages at ${c.eff}% efficiency`, res.ok ? f(res.stages, 2) : '—'], ['Stages to install', res.ok ? String(res.wholeStages) : '—'],
      ['Stripped organic', `${f(res.stripped, d)} g/L`], ['Stripping', `${f(res.stripPct, 1)}%`], [i ? 'Strip liquor flow' : 'Electrolyte flow', `${fs(x.flow, 0)} m³/h`],
      [i ? `${x.metal} to strip liquor` : 'Metal to tankhouse', x.pay ? `${fs((x.flow * (c.advance - c.spent) * 24) / 1000, 2)} t/d` : `${fs(x.flow * (c.advance - c.spent) * 24, 2)} kg/d`],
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
<div class="c"><small>Metal recovered</small><b>${fs(o.metalTd, 1)} t/d</b></div>
${scrubOn ? `<div class="c hi"><small>Scrub / wash stages</small><b>${banks.map((b) => b.s.stages).join(' + ')}</b></div>
<div class="c"><small>Scrub / wash liquor</small><b>${fs(banks.reduce((a, b) => a + b.liquorFlow, 0), 1)} m³/h</b></div>
<div class="c"><small>Organic to strip</small><b>${f(scrub.metalOrg, 2)} g/L</b></div>
<div class="c"><small>Impurities to strip</small><b>${fs(banks[banks.length - 1].rows.reduce((a, r) => a + r.toStripKgd, 0), 1)} kg/d</b></div>` : ''}
${k.strip ? `<div class="c hi"><small>Strip stages to install</small><b>${strips.map((x) => (x.res.ok ? x.res.wholeStages : '—')).join(' + ')}</b></div>
<div class="c"><small>Stripping</small><b>${f(strip.stripPct, 1)}%</b></div>
<div class="c"><small>Stripped organic</small><b>${f(o.finalOrg, 2)} g/L</b></div>
<div class="c"><small>Electrolyte flow</small><b>${fs(strips[0].flow, 0)} m³/h</b></div>` : ''}
</div>
<p class="note">${esc(metalName)} solvent extraction with ${esc(k.extractant || 'the extractant tested')}. ${ext.ok ? `A PLS of ${f(k.feed, 2)} g/L${scrubOn && recycle ? ` (${f(scrub.feedAq, 2)} g/L after mixing with recycled scrub liquor)` : ''} is extracted to a ${f(k.raff, 2)} g/L raffinate at O/A ${f(k.oa, 2)} (${f(k.oa / o.oaMin, 2)} × the minimum O/A of ${f(o.oaMin, 3)}), which needs ${f(ideal.stages, 2)} theoretical stages, or ${ext.wholeStages} mixer-settlers at ${k.eff}% stage efficiency.` : 'The extraction case does not solve with these inputs; see the issues below.'}${scrubOn ? ` Before stripping, the loaded organic passes ${banks.map((b, i) => `${bankName(b.s, i, banks.length).toLowerCase()} (${b.s.stages} stage${b.s.stages > 1 ? 's' : ''} at O/A ${f(b.s.oa, 1)})`).join(', then ')}.` : ''}${k.strip && strip.ok ? ` Stripping to a ${f(k.advance, 1)} g/L advance electrolyte from ${f(k.spent, 1)} g/L spent at strip O/A ${f(k.soa, 2)} needs ${strip.wholeStages} stage${strip.wholeStages > 1 ? 's' : ''} and leaves ${f(strip.stripped, 2)} g/L on the stripped organic.` : ''}${k.strip && strips.length > 1 ? ` ${strips.slice(1).map((x, i) => `Strip ${i + 2} takes ${esc(x.metal)}${x.res.ok ? ` in ${x.res.wholeStages} stage${x.res.wholeStages > 1 ? 's' : ''}` : ', which does not solve'}.`).join(' ')}` : ''}</p>
${svgCircuit ? `<div class="fig">${svgCircuit}</div><p class="cap">Circuit with the whole stages to install. Yellow: organic. Blue: aqueous.</p>` : ''}
${issues.length ? `<div class="issues"><b>Issues to review</b><ul>${issues.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}

<h2>2. Extraction</h2>
<div class="two"><div><h3>Inputs</h3>${kv([
    ['Metal', esc(metalName)], ['Extractant / diluent', esc(k.extractant || '—')], ['PLS flow', `${fs(k.flow, 0)} m³/h`], ['PLS grade', `${f(k.feed, 3)} g/L`], ['Target raffinate', `${f(k.raff, 3)} g/L`],
    ['O/A ratio', f(k.oa, 3)], ['Barren organic', `${f(k.barren, 3)} g/L`], ['Stage efficiency', `${k.eff}%`], ['Availability', `${k.avail}%`], ['Isotherm', esc(modelText(k.isoModel, k.iso))],
  ])}</div><div><h3>Results</h3>${kv([
    ['Theoretical stages', ideal.ok ? f(ideal.stages, 2) : '—'], [`Stages at ${k.eff}% efficiency`, ext.ok ? f(ext.stages, 2) : '—'], ['Stages to install', ext.ok ? String(ext.wholeStages) : '—'],
    ['Extraction', `${f(ext.extractionPct, 1)}%`], ['Loaded organic', `${f(ext.loaded, 3)} g/L`], ['Net transfer', `${f(ext.loaded - k.barren, 3)} g/L`],
    ['Minimum O/A (pinch)', f(o.oaMin, 3)], ['O/A ÷ O/A min', f(k.oa / o.oaMin, 2)], ['Approach to max load', `${f((ext.loaded / o.maxLoad) * 100, 0)}%`],
    ['Organic flow', `${fs(o.orgFlow, 0)} m³/h`], ['Metal recovered', `${fs(o.metalTd, 2)} t/d · ${f(o.metalTy, 0)} t/y`],
  ])}</div></div>
${svgExt ? `<div class="fig">${svgExt}</div><p class="cap">Figure 1. Extraction McCabe-Thiele diagram at ${k.eff}% stage efficiency. Stage 1 is the PLS / loaded-organic end.</p>` : ''}
${svgSweep ? `<div class="fig">${svgSweep}</div><p class="cap">Figure 2. Extraction stages against O/A for the same PLS, raffinate and barren organic. The dot is the design O/A.</p>` : ''}
<div class="two"><div><h3>Stage balance (g/L)</h3>${ext.rows.length ? stageTable(ext.rows) : '<p class="note">—</p>'}</div><div><h3>Extraction isotherm test points</h3>${isoTable(k.iso)}</div></div>
${metalsSection()}

${banks.map(scrubSection).join('\n')}
${k.strip ? strips.map(stripSection).join('\n') : ''}

<h2>${++section}. Method and assumptions</h2>
<ul class="note">
<li>Counter-current mixer-settlers, solved graphically by McCabe-Thiele. Isotherms are either interpolated linearly between the test points (held flat beyond the last point) or drawn from a fitted Langmuir, Freundlich or linear model, as stated in the inputs. Models are fitted by linearised least squares; R² is on organic loading.</li>
<li>Extraction operating line: organic = barren + (aqueous − raffinate) / (O/A). Stripping operating line: organic = stripped + (aqueous − spent) / (strip O/A).</li>
<li>Stage efficiency is a Murphree efficiency on the phase losing metal (aqueous in extraction, organic in stripping); the steps stop short of the isotherm by that fraction.</li>
${o.front.co.some(Boolean) ? `<li>Co-extracted metals: counter-current balance over the same stages, efficiency and O/A. The distribution ratio of each metal is interpolated between the tests at the ${esc(o.payName)} loading of the organic in that stage. Outside the tested loadings the nearest test is used.</li>
` : ''}<li>Minimum O/A is the O/A at which the extraction operating line first touches the isotherm. ${scrubOn ? 'Organic losses and degradation are' : 'Entrainment, wash stages, aqueous recycle and organic degradation are'} not included.</li>${scrubOn ? `
<li>Scrub and wash: counter-current stages with ideal dilution of the entrained PLS droplets, at the stage efficiency given. A scrub also uses, for each metal, either the scrub test points, a model fitted to them or a constant distribution ratio D, as listed; a wash leaves co-extracted metals on the organic. The number of stages is stepped off between the equilibrium line and the operating line, as in stripping. Entrainment is the same leaving every stage. Entrained pay metal is left out of the metal balance. ${o.front.co.some(Boolean) ? 'Metals with extraction tests that return to the PLS with the scrub liquor are followed around the loop.' : 'Build-up of impurities through the liquor recycle is not modelled.'}</li>` : ''}${k.strip && strips.length > 1 ? `
<li>Strips in series each take one metal; the other metals are assumed to stay on the organic through that strip.</li>` : ''}
<li>These are screening estimates for sizing and test planning. Confirm stage counts, kinetics and phase disengagement with continuous pilot runs.</li>
</ul>
${k.notes ? `<h3>Notes</h3><p class="note">${esc(k.notes).replace(/\n/g, '<br>')}</p>` : ''}
<footer><span>Generated with HydroCore SX staging v${toolVersion('sx-staging')} · hydrometinsight.com/hydrocore</span><span>${date}</span></footer>
</div></body></html>`
}
