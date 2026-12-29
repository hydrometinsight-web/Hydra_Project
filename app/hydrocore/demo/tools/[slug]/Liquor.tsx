'use client'

// The liquor panel and the pH chart shared by the pH, neutralisation and precipitation tools.
import { useId, useMemo, useRef, useState } from 'react'
import { useSaved } from '../../calc/store'
import { ACID_M, METALS_AQ, acidFor, feedPH, metalOf, type Medium, type PhInput } from '@/lib/hydrocore/aqueous'
import type { Goal } from '@/lib/hydrocore/precip'
import { Num, Pick } from './Tools'

type Metal = { id: string; gl: number }
export type LiquorExample = { name: string; medium: Medium; acid: number; na?: number; metals: [string, number][]; goals?: Record<string, Goal> }
/** Rounded figures of typical liquors, only as a start. */
export const LIQUORS: LiquorExample[] = [
  { name: 'Nickel laterite leach', medium: 'sulfate', acid: 30, metals: [['Ni', 5], ['Co', 0.5], ['Fe3', 3], ['Al', 4], ['Cr', 0.3], ['Mn', 2], ['Mg', 5]], goals: { Fe3: 'remove', Al: 'remove', Cr: 'remove', Ni: 'keep', Co: 'keep' } },
  { name: 'Battery black mass', medium: 'sulfate', acid: 10, metals: [['Ni', 20], ['Co', 7], ['Mn', 6], ['Cu', 1.5], ['Fe3', 1], ['Al', 2]], goals: { Fe3: 'remove', Al: 'remove', Ni: 'keep', Co: 'keep', Mn: 'keep' } },
  { name: 'Zinc leach', medium: 'sulfate', acid: 5, metals: [['Zn', 120], ['Fe3', 2], ['Al', 0.3], ['Cu', 0.5], ['Cd', 0.3]], goals: { Fe3: 'remove', Al: 'remove', Zn: 'keep', Cu: 'keep', Cd: 'keep' } },
  { name: 'Acid mine water', medium: 'sulfate', acid: 0.3, metals: [['Fe3', 0.3], ['Al', 0.1], ['Zn', 0.1], ['Cu', 0.02], ['Mn', 0.05], ['Mg', 0.2]], goals: { Fe3: 'remove', Al: 'remove', Zn: 'remove', Cu: 'remove', Mn: 'remove' } },
]

/** The feed of a tool, saved with the calculation. */
export function useLiquor(start: { acid: number; metals: Metal[] }) {
  const [medium, setMedium] = useSaved<string>('medium', 'sulfate'), [by, setBy] = useSaved('by', 'acid')
  const [acid, setAcid] = useSaved('acid', start.acid), [ph, setPh] = useSaved('feedPH', 1.5)
  const [metals, setMetals] = useSaved<Metal[]>('metals', start.metals), [na, setNa] = useSaved('na', 0), [tempC, setT] = useSaved('tempC', 25)
  const med = (medium === 'chloride' ? 'chloride' : 'sulfate') as Medium
  const clean = useMemo(() => (Array.isArray(metals) ? metals.filter((m) => m && metalOf(m.id) && m.gl >= 0) : []), [metals])
  const feed: PhInput = useMemo(() => {
    const p: PhInput = { medium: med, metals: clean, acidGL: acid, naGL: na, tempC, aged: false, alkali: 'NaOH', sulfide: 'NaHS', sGL: 0 }
    return by === 'ph' ? { ...p, acidGL: acidFor(p, ph) } : p
  }, [med, clean, acid, na, tempC, by, ph])
  const pH = useMemo(() => feedPH(feed), [feed])
  const load = (e: LiquorExample) => { setMedium(e.medium); setBy('acid'); setAcid(e.acid); setNa(e.na ?? 0); setMetals(e.metals.map(([id, gl]) => ({ id, gl }))); setT(25) }
  return { feed, pH, med, by, acid, ph, metals: clean, na, tempC, setMedium, setBy, setAcid, setPh, setMetals, setNa, setT, load }
}
export type Liquor = ReturnType<typeof useLiquor>

/** A name inside a sentence: Iron(III) becomes iron(III). */
export const inText = (n: string) => n.charAt(0).toLowerCase() + n.slice(1)
export const tiny = (v: number) => (!isFinite(v) ? '–' : v < 5e-6 ? '< 0.01' : v < 1e-3 ? String(+(v * 1000).toPrecision(2)) : String(+(v * 1000).toPrecision(3)))
/** g/L above 0.1, mg/L below. */
export const conc = (gl: number) => (gl >= 0.1 ? `${+gl.toPrecision(3)} g/L` : gl <= 0 ? '0' : `${tiny(gl)} mg/L`)

export function LiquorPanel({ q, goals, onGoal, onLoad, children }: { q: Liquor; goals?: Record<string, Goal>; onGoal?: (id: string, g: Goal | null) => void; onLoad?: (e: LiquorExample) => void; children?: React.ReactNode }) {
  const left = METALS_AQ.filter((m) => !q.metals.some((x) => x.id === m.id)), acidName = ACID_M[q.med].name, extreme = q.by === 'ph' && q.feed.acidGL === 0
  return (
    <>
      <h2 className="text-sm font-bold">Liquor</h2>
      <div>
        <div className="mb-1.5 text-xs font-semibold text-slate-300">Start from an example</div>
        <div className="flex flex-wrap gap-1.5">{LIQUORS.map((e) => <button key={e.name} type="button" onClick={() => { q.load(e); onLoad?.(e) }} className="h-8 rounded-md border border-[#1f2b45] px-2.5 text-xs font-semibold text-slate-300 hover:border-[#93D419] hover:text-white">{e.name}</button>)}</div>
      </div>
      <Pick label="Solution" value={q.med} onChange={q.setMedium} options={[['sulfate', 'Sulfate, H2SO4'], ['chloride', 'Chloride, HCl']]} />
      <div>
        <div role="group" aria-label="Acidity known as" className="mb-2 flex gap-1 rounded-lg border border-[#1f2b45] p-0.5 text-xs font-semibold">
          {([['acid', 'I know the free acid'], ['ph', 'I know the pH']] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={q.by === k} onClick={() => { if (k === 'ph' && q.by !== 'ph') q.setPh(Math.round(q.pH * 100) / 100); q.setBy(k) }} className={`h-8 flex-1 rounded-md ${q.by === k ? 'bg-[#1a2744] text-white' : 'text-slate-400 hover:text-white'}`}>{t}</button>)}
        </div>
        {q.by === 'ph' ? <Num label="Measured pH, at the temperature below" value={q.ph} onChange={q.setPh} min={-1} max={12} /> : <Num label={`Free acid, ${acidName}`} unit="g/L" value={q.acid} onChange={q.setAcid} max={600} />}
        <p className="mt-1.5 text-xs text-slate-400">{q.by === 'ph' ? (extreme ? 'No free acid: the metal salts alone give this pH or a lower one.' : `Free acid ${+q.feed.acidGL.toPrecision(3)} g/L ${acidName}`) : `This gives pH ${q.pH.toFixed(2)}`}</p>
      </div>
      <div>
        <div className="mb-1.5 flex justify-between text-xs font-semibold text-slate-300"><span>Dissolved metals</span><span className="font-normal text-slate-400">g/L{onGoal ? ', and what to do with them' : ''}</span></div>
        <div className="flex flex-col gap-1.5">
          {q.metals.map((m) => <MetalRow key={m.id} m={m} goal={goals?.[m.id]} onGoal={onGoal && ((g) => onGoal(m.id, g))} onChange={(gl) => q.setMetals(q.metals.map((x) => (x.id === m.id ? { ...x, gl } : x)))} onDrop={() => q.setMetals(q.metals.filter((x) => x.id !== m.id))} />)}
          {left.length > 0 && (
            <select aria-label="Add a metal" value="" onChange={(e) => e.target.value && q.setMetals([...q.metals, { id: e.target.value, gl: 1 }])} className="h-9 rounded-lg border border-dashed border-[#1f2b45] bg-[#0b1220] px-3 text-sm font-semibold text-slate-300 focus:border-[#93D419] focus:outline-none">
              <option value="">+ Add metal</option>{left.map((i) => <option key={i.id} value={i.id}>{i.name}, {i.label}</option>)}
            </select>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3"><Num label="Temperature" unit="°C" value={q.tempC} onChange={q.setT} min={5} max={95} /><Num label="Sodium, as salt" unit="g/L" value={q.na} onChange={q.setNa} max={150} /></div>
      {children}
    </>
  )
}

function MetalRow({ m, goal, onGoal, onChange, onDrop }: { m: Metal; goal?: Goal; onGoal?: (g: Goal | null) => void; onChange: (v: number) => void; onDrop: () => void }) {
  const d = metalOf(m.id)!, [t, setT] = useState(String(m.gl)), [was, setWas] = useState(m.gl)
  if (m.gl !== was) { setWas(m.gl); if (Number(t.replace(',', '.')) !== m.gl) setT(String(m.gl)) }
  return (
    <div className="flex items-center gap-2">
      <span className="flex w-12 shrink-0 items-center gap-1.5 text-sm text-white" title={d.name}><i className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />{d.label}</span>
      <input aria-label={`${d.name}, g/L`} inputMode="decimal" value={t} onChange={(e) => { setT(e.target.value); const v = Number(e.target.value.replace(',', '.')); if (e.target.value !== '' && isFinite(v) && v >= 0 && v <= 400) onChange(v) }} className="h-9 min-w-0 flex-1 rounded-lg border border-[#1f2b45] bg-[#0b1220] px-2.5 text-right font-mono text-sm text-white focus:border-[#93D419] focus:outline-none" />
      {onGoal && (
        <select aria-label={`What to do with ${d.name}`} value={goal ?? ''} onChange={(e) => onGoal((e.target.value || null) as Goal | null)} className={`h-9 w-[92px] rounded-lg border border-[#1f2b45] bg-[#0b1220] px-1.5 text-xs font-semibold focus:border-[#93D419] focus:outline-none ${goal === 'keep' ? 'text-[#93D419]' : goal === 'remove' ? 'text-amber-200' : 'text-slate-400'}`}>
          <option value="">Either</option><option value="remove">Remove</option><option value="keep">Keep</option>
        </select>
      )}
      <button type="button" aria-label={`Remove ${d.name} from the list`} onClick={onDrop} className="h-9 px-1 text-slate-400 hover:text-red-300">×</button>
    </div>
  )
}

export type Line = { id: string; label: string; color: string; y: number[]; dash?: boolean; pts?: number[][] }
/** Lines over pH or dose, with a marker that follows the setting; a click moves it. */
export function LineChart({ x, lines, at, onAt, xLabel, yLabel, yMax = 100, yUnit = '%', xStep, band, markX, digits = 1, name, plain, dotY }: {
  x: number[]; lines: Line[]; at: number; onAt?: (v: number) => void; xLabel: string; yLabel: string; yMax?: number; yUnit?: string; xStep: number
  band?: { from: number; to: number; ok: boolean } | null; markX?: { x: number; label: string }; digits?: number; name: string; plain?: boolean; dotY?: number
}) {
  const svg = useRef<SVGSVGElement>(null), [hover, setHover] = useState<number | null>(null), clip = useId()
  const W = 960, H = 330, X0 = 46, X1 = 944, Y0 = 280, Y1 = 20, lo = x[0], hi = x[x.length - 1]
  const px = (v: number) => X0 + ((v - lo) / (hi - lo)) * (X1 - X0), py = (v: number) => Y0 - (Math.min(yMax, Math.max(0, v)) / yMax) * (Y0 - Y1)
  const val = (l: Line, v: number) => { const i = Math.min(x.length - 2, Math.max(0, Math.floor(((v - lo) / (hi - lo)) * (x.length - 1)))), t = (v - x[i]) / (x[i + 1] - x[i]); return l.y[i] + (l.y[i + 1] - l.y[i]) * Math.min(1, Math.max(0, t)) }
  const pos = (e: React.PointerEvent) => { const r = svg.current!.getBoundingClientRect(), v = lo + (((e.clientX - r.left) / r.width) * W - X0) / (X1 - X0) * (hi - lo); return v < lo - 0.02 * (hi - lo) || v > hi + 0.02 * (hi - lo) ? null : Math.min(hi, Math.max(lo, v)) }
  // Names sit where a line passes the middle; neighbours step up and down so they do not touch
  const names = lines.flatMap((l) => { const i = l.y.findIndex((v) => v >= yMax / 2); return i > 0 ? [{ l, x: px(x[i]) }] : [] }).sort((a, b) => a.x - b.x)
  let row = 0, last = -99
  const placed = names.map((n) => { row = n.x - last < 40 ? (row + 1) % 4 : 0; last = n.x; const want = [0.5, 0.36, 0.64, 0.22][row] * yMax, i = Math.max(1, n.l.y.findIndex((v) => v >= want)); return { ...n, tx: px(x[i]), ty: py(want) } })
  const ticks = Array.from({ length: Math.floor((hi - Math.ceil(lo / xStep) * xStep) / xStep + 1e-9) + 1 }, (_, i) => Math.ceil(lo / xStep) * xStep + i * xStep), show = hover ?? null
  const tip = show === null ? [] : [...lines].map((l) => ({ l, v: val(l, show) })).sort((a, b) => b.v - a.v)
  return (
    <div className="relative">
      <svg ref={svg} data-chart={name} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${yLabel} against ${xLabel}: ${lines.map((l) => `${l.label} ${val(l, at).toFixed(0)}${yUnit}`).join(', ')} at ${at.toFixed(digits)}`} className={`block w-full touch-none select-none ${onAt ? 'cursor-crosshair' : ''}`}
        onPointerMove={(e) => { const v = pos(e); setHover(v); if (v !== null && onAt && e.buttons === 1) onAt(Number(v.toFixed(digits))) }} onPointerLeave={() => setHover(null)} onPointerDown={(e) => { const v = pos(e); if (v !== null && onAt) { e.currentTarget.setPointerCapture(e.pointerId); onAt(Number(v.toFixed(digits))) } }}>
        <clipPath id={clip}><rect x={X0} y={Y1 - 4} width={X1 - X0} height={Y0 - Y1 + 6} /></clipPath>
        {band && band.ok && <><rect x={px(Math.max(lo, band.from))} y={Y1} width={Math.max(2, px(Math.min(hi, band.to)) - px(Math.max(lo, band.from)))} height={Y0 - Y1} fill="#93D419" fillOpacity=".13" /></>}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f}><path d={`M${X0} ${py(f * yMax)}H${X1}`} stroke="#1f2b45" /><text x={X0 - 8} y={py(f * yMax) + 4} fontSize="12" fill="#94a3b8" textAnchor="end">{+(f * yMax).toPrecision(3)}</text></g>)}
        {ticks.map((v) => <text key={v} x={px(v)} y={Y0 + 18} fontSize="12" fill="#94a3b8" textAnchor="middle">{+v.toFixed(2)}</text>)}
        <text x={X1} y={H - 8} fontSize="12.5" fill="#94a3b8" textAnchor="end">{xLabel}</text><text x={X0} y={H - 8} fontSize="12.5" fill="#94a3b8">{yLabel}</text>
        {markX && markX.x > lo && markX.x < hi && <><path d={`M${px(markX.x)} ${Y1}V${Y0}`} stroke="#94a3b8" strokeDasharray="2 4" /><text x={px(markX.x) + 5} y={Y0 - 7} fontSize="11.5" fill="#94a3b8">{markX.label}</text></>}
        <g clipPath={`url(#${clip})`}>{lines.map((l) => <path key={l.id} d={(l.pts ?? l.y.map((v, i) => [x[i], v])).map(([a, v], i) => `${i ? 'L' : 'M'}${px(a).toFixed(1)} ${py(v).toFixed(1)}`).join('')} fill="none" stroke={l.color} strokeWidth="2.4" strokeLinejoin="round" strokeDasharray={l.dash ? '5 4' : undefined} />)}</g>
        {lines.length > 1 && !plain && placed.map(({ l, tx, ty }) => <g key={l.id}><rect x={tx - 17} y={ty - 9} width="34" height="18" rx="4" fill="#111c33" /><text x={tx} y={ty + 4.5} fontSize="12.5" fontWeight="700" fill="#e2e8f0" textAnchor="middle">{l.label}</text></g>)}
        <path d={`M${px(at)} ${Y1 - 6}V${Y0}`} stroke="#93D419" strokeWidth="2" /><circle cx={px(at)} cy={Y1 - 8} r="5.5" fill="#93D419" />
        {lines.length === 1 && !plain && <circle cx={px(at)} cy={py(dotY ?? val(lines[0], at))} r="5" fill="#93D419" stroke="#0b1220" strokeWidth="2" />}
        {show !== null && <path d={`M${px(show)} ${Y1}V${Y0}`} stroke="#cbd5e1" strokeWidth="1" />}
      </svg>
      {show !== null && tip.length > 0 && (
        <div aria-hidden className="pointer-events-none absolute top-3 z-10 min-w-[120px] rounded-lg border border-[#2a3a5c] bg-[#0f1a2e] px-3 py-2 text-xs shadow-xl" style={px(show) < W * 0.62 ? { left: `${((px(show) + 12) / W) * 100}%` } : { right: `${((W - px(show) + 12) / W) * 100}%` }}>
          <div className="mb-1 font-semibold text-white">{xLabel.replace(/,.*/, '')} {show.toFixed(digits)}</div>
          {tip.map(({ l, v }) => <div key={l.id} className="flex items-center gap-2 text-slate-300"><i className="h-2 w-2 rounded-full" style={{ background: l.color }} />{l.label}<span className="ml-auto pl-3 font-mono text-white">{v > 99.9 && v < 100 && yUnit === '%' ? '> 99.9' : v >= 100 ? Math.round(v) : +v.toPrecision(3)}{yUnit}</span></div>)}
        </div>
      )}
    </div>
  )
}

/** pH setting with a slider and a box. */
export function PhSlider({ value, onChange, min = 0.5, max = 12, label = 'pH' }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label?: string }) {
  return (
    <div className="flex items-end gap-4">
      <label className="flex-1 text-xs font-semibold text-slate-300">{label}<input type="range" min={min} max={max} step={0.1} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 block h-6 w-full accent-[#93D419]" /></label>
      <div className="w-24"><Num label="pH" value={value} onChange={onChange} min={min} max={max} /></div>
    </div>
  )
}
export const Limits = () => <>Equilibrium with constants of MINTEQA2 version 4 (US EPA), as distributed with PHREEQC by the USGS. Expect about ±0.3 pH in strong liquors, and more for aged or impure solids. Real solids also carry some nickel, cobalt and zinc down with iron and aluminium, which equilibrium does not show: confirm losses in the laboratory.</>
