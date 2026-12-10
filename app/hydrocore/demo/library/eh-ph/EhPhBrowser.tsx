'use client'

import { useMemo, useState } from 'react'
import {
  EHPH_DIAGRAMS, KIND_LABEL, PH_MAX, PH_MIN, computeGrid, predominant,
  waterHydrogen, waterOxygen, type EhPhDiagram, type EhPhSpecies,
} from '@/lib/hydrocore/ehph'

const W = 640
const H = 480
const PAD = { l: 54, r: 18, t: 16, b: 42 }
const plotW = W - PAD.l - PAD.r
const plotH = H - PAD.t - PAD.b
const ACTIVITIES = [0, -2, -4, -6] as const
const sup = (n: number) => String(n).replace(/-/g, '⁻').replace(/\d/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c])
const actLabel = (l: number) => (l === 0 ? '1 M' : `10${sup(l)} M`)

function DiagramSvg({
  d, logA, active, onPick,
}: { d: EhPhDiagram; logA: number; active: string | null; onPick: (id: string | null) => void }) {
  const grid = useMemo(() => computeGrid(d, logA), [d, logA])
  const [hover, setHover] = useState<{ pH: number; eh: number; s: EhPhSpecies } | null>(null)
  const xOf = (pH: number) => PAD.l + ((pH - PH_MIN) / (PH_MAX - PH_MIN)) * plotW
  const yOf = (eh: number) => PAD.t + ((d.ehMax - eh) / (d.ehMax - d.ehMin)) * plotH
  const cw = plotW / grid.nx
  const ch = plotH / grid.ny
  const line = (f: (pH: number) => number) => `M${xOf(0)} ${yOf(f(0))}L${xOf(14)} ${yOf(f(14))}`
  const ticks: number[] = []
  for (let e = Math.ceil(d.ehMin * 2) / 2; e <= d.ehMax + 1e-9; e += 0.5) ticks.push(Math.round(e * 10) / 10)

  function at(e: React.MouseEvent<SVGRectElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const pH = PH_MIN + ((e.clientX - r.left) / r.width) * (PH_MAX - PH_MIN)
    const eh = d.ehMax - ((e.clientY - r.top) / r.height) * (d.ehMax - d.ehMin)
    return { pH, eh, s: predominant(d, pH, eh, logA) }
  }

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none" role="img" aria-label={`Eh–pH diagram for ${d.system}`}>
        <rect x="0" y="0" width={W} height={H} fill="#0b1220" rx="12" />
        {/* Fields: opaque cells composited once per group, so cell seams do not show */}
        <g shapeRendering="crispEdges" opacity={active ? 0.3 : 0.62}>
          {grid.runs.map((r, i) => (
            <rect key={i} x={PAD.l + r.x0 * cw} y={PAD.t + r.row * ch} width={(r.x1 - r.x0) * cw + 0.5} height={ch + 0.5} fill={d.species[r.idx].color} />
          ))}
        </g>
        {active && (
          <g shapeRendering="crispEdges" opacity={0.9}>
            {grid.runs.filter((r) => d.species[r.idx].id === active).map((r, i) => (
              <rect key={i} x={PAD.l + r.x0 * cw} y={PAD.t + r.row * ch} width={(r.x1 - r.x0) * cw + 0.5} height={ch + 0.5} fill={d.species[r.idx].color} />
            ))}
          </g>
        )}
        <path d={line(waterOxygen)} fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="6 4" />
        <path d={line(waterHydrogen)} fill="none" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="6 4" />
        <text x={xOf(13.8)} y={yOf(waterOxygen(13.8)) - 6} textAnchor="end" fontSize="10.5" fill="#38bdf8">O₂ / H₂O</text>
        <text x={xOf(13.8)} y={yOf(waterHydrogen(13.8)) - 6} textAnchor="end" fontSize="10.5" fill="#94a3b8">H⁺ / H₂</text>
        {grid.labels.map((l) => {
          const s = d.species[l.idx]
          return (
            <text
              key={s.id}
              x={xOf(l.pH)}
              y={yOf(l.eh)}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="13"
              fontWeight="700"
              fill={active && active !== s.id ? '#94a3b8' : '#fff'}
              className="pointer-events-none"
            >
              {s.label}
            </text>
          )
        })}
        <rect x={PAD.l} y={PAD.t} width={plotW} height={plotH} fill="none" stroke="#24324f" strokeWidth="1.5" />
        {/* hit area for hover read-out and click to select */}
        <rect
          x={PAD.l}
          y={PAD.t}
          width={plotW}
          height={plotH}
          fill="transparent"
          className="cursor-crosshair"
          onMouseMove={(e) => setHover(at(e))}
          onMouseLeave={() => setHover(null)}
          onClick={(e) => {
            const h = at(e)
            onPick(active === h.s.id ? null : h.s.id)
          }}
        />
        {[0, 2, 4, 6, 8, 10, 12, 14].map((pH) => (
          <g key={`x${pH}`}>
            <line x1={xOf(pH)} y1={PAD.t + plotH} x2={xOf(pH)} y2={PAD.t + plotH + 5} stroke="#64748b" />
            <text x={xOf(pH)} y={PAD.t + plotH + 18} textAnchor="middle" fontSize="11" fill="#94a3b8">{pH}</text>
          </g>
        ))}
        {ticks.map((eh) => (
          <g key={`y${eh}`}>
            <line x1={PAD.l - 5} y1={yOf(eh)} x2={PAD.l} y2={yOf(eh)} stroke="#64748b" />
            <text x={PAD.l - 8} y={yOf(eh) + 3.5} textAnchor="end" fontSize="11" fill="#94a3b8">{eh.toFixed(1)}</text>
          </g>
        ))}
        <text x={PAD.l + plotW / 2} y={H - 8} textAnchor="middle" fontSize="12" fill="#94a3b8">pH</text>
        <text x={14} y={PAD.t + plotH / 2} textAnchor="middle" fontSize="12" fill="#94a3b8" transform={`rotate(-90 14 ${PAD.t + plotH / 2})`}>
          Eh, V vs SHE
        </text>
        {hover && (
          <g className="pointer-events-none">
            <line x1={xOf(hover.pH)} y1={PAD.t} x2={xOf(hover.pH)} y2={PAD.t + plotH} stroke="#fff" strokeOpacity=".35" />
            <line x1={PAD.l} y1={yOf(hover.eh)} x2={PAD.l + plotW} y2={yOf(hover.eh)} stroke="#fff" strokeOpacity=".35" />
          </g>
        )}
      </svg>
      <div className="px-2 pt-1 font-mono text-[12px] text-slate-300" aria-live="polite">
        {hover ? (
          <>pH {hover.pH.toFixed(2)} · Eh {hover.eh.toFixed(3)} V → <span className="font-bold text-white">{hover.s.label}</span></>
        ) : (
          <span className="text-slate-500">Hover over the diagram to read pH, Eh and the stable species</span>
        )}
      </div>
    </div>
  )
}

function SpeciesCard({ s, on }: { s: EhPhSpecies; on: boolean }) {
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${on ? 'border-[#93D419] bg-[#93D419]/10' : 'border-[#1f2b45] bg-[#111c33]'}`}>
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: s.color }} />
        <span className="text-sm font-bold text-white">{s.label}</span>
        <span className="ml-auto text-[11px] text-slate-500">{KIND_LABEL[s.kind]}</span>
      </div>
      <div className="mt-1 font-mono text-[11px] text-slate-500">ΔGf° {s.G === 0 ? '0' : s.G.toFixed(1)} kJ/mol</div>
      {s.note && <p className="mt-1 text-[12px] leading-snug text-slate-400">{s.note}</p>}
    </div>
  )
}

export default function EhPhBrowser() {
  const [id, setId] = useState(EHPH_DIAGRAMS[0].id)
  const [logA, setLogA] = useState<number>(-6)
  const [sel, setSel] = useState<string | null>(null)
  const d = EHPH_DIAGRAMS.find((x) => x.id === id) ?? EHPH_DIAGRAMS[0]

  // Only list species that actually predominate somewhere at this activity
  const shown = useMemo(() => {
    const g = computeGrid(d, logA, 140, 110)
    const used = new Set<number>()
    g.cells.forEach((c) => used.add(c))
    return d.species.filter((_, i) => used.has(i))
  }, [d, logA])
  const hidden = d.species.filter((s) => !shown.includes(s))

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Metal">
          {EHPH_DIAGRAMS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={x.id === d.id}
              onClick={() => { setId(x.id); setSel(null) }}
              className={`h-9 min-w-[44px] rounded-full border px-3 text-sm font-bold ${
                x.id === d.id ? 'border-[#93D419] bg-[#1d3a12] text-[#93D419]' : 'border-[#1f2b45] text-slate-300 hover:text-white'
              }`}
            >
              {x.metal}
            </button>
          ))}
        </div>
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-400">
          Dissolved metal activity
          <select
            value={logA}
            onChange={(e) => setLogA(Number(e.target.value))}
            className="h-9 rounded-lg border border-[#1f2b45] bg-[#111c33] px-2 text-sm text-white focus:border-[#93D419] focus:outline-none"
          >
            {ACTIVITIES.map((a) => <option key={a} value={a}>{actLabel(a)}</option>)}
          </select>
        </label>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)]">
        <div className="overflow-hidden rounded-2xl border border-[#1f2b45] bg-[#0b1220]">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#1f2b45] px-4 py-3">
            <h2 className="text-base font-bold text-white">{d.system}</h2>
            <span className="rounded-md bg-[#111c33] px-2 py-0.5 font-mono text-[11px] text-slate-400">25 °C · {actLabel(logA)} {d.metal}</span>
            <span className="ml-auto text-[11px] text-slate-500">Click a field to highlight it</span>
          </div>
          <div className="p-2 sm:p-3">
            <DiagramSvg d={d} logA={logA} active={sel} onPick={setSel} />
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <section className="rounded-2xl border border-[#1f2b45] bg-[#111c33] p-4">
            <div className="font-mono text-[11px] font-semibold tracking-wider text-[#93D419]">HYDROMET CONTEXT</div>
            <h3 className="mt-1 text-lg font-bold text-white">{d.name}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{d.hydromet}</p>
            <p className="mt-3 text-[13px] leading-relaxed text-slate-400">{d.note}</p>
          </section>
          <section>
            <h3 className="mb-2 text-sm font-bold text-white">Stability fields</h3>
            <div className="flex flex-col gap-2">
              {shown.map((s) => (
                <button key={s.id} type="button" onClick={() => setSel(sel === s.id ? null : s.id)} className="text-left">
                  <SpeciesCard s={s} on={sel === s.id} />
                </button>
              ))}
            </div>
            {hidden.length > 0 && (
              <p className="mt-2 text-[12px] text-slate-500">
                Also considered, not predominant at {actLabel(logA)}: {hidden.map((s) => s.label).join(', ')}.
              </p>
            )}
          </section>
        </aside>
      </div>

      <p className="rounded-xl border border-[#1f2b45] bg-[#111c33] px-4 py-3 text-[12px] leading-relaxed text-slate-500">
        Computed predominance diagrams: at each pH and Eh the species with the lowest Gibbs energy is shown, using standard
        ΔGf° values at 25 °C (NBS tables, Pourbaix Atlas), unit activity for solids and the chosen activity for dissolved metal.
        Dashed lines are the water stability limits at 1 atm. Complexing ligands (SO₄²⁻, Cl⁻, CN⁻, NH₃, CO₃²⁻), temperature and
        kinetics shift real systems; use for orientation, not speciation design.
      </p>
    </div>
  )
}
