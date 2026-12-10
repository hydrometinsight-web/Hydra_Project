'use client'

import { useMemo, useState } from 'react'
import {
  EHPH_DIAGRAMS, EH_MAX, EH_MIN, KIND_LABEL, PH_MAX, PH_MIN,
  waterHydrogen, waterOxygen, type EhPhDiagram, type EhPhRegion,
} from '@/lib/hydrocore/ehph'

const W = 640
const H = 480
const PAD = { l: 52, r: 18, t: 18, b: 42 }
const plotW = W - PAD.l - PAD.r
const plotH = H - PAD.t - PAD.b

const xOf = (pH: number) => PAD.l + ((pH - PH_MIN) / (PH_MAX - PH_MIN)) * plotW
const yOf = (eh: number) => PAD.t + ((EH_MAX - eh) / (EH_MAX - EH_MIN)) * plotH

function poly(points: [number, number][]) {
  return points.map(([pH, eh]) => `${xOf(pH).toFixed(1)},${yOf(eh).toFixed(1)}`).join(' ')
}

function centroid(points: [number, number][]) {
  const n = points.length
  const s = points.reduce((a, [pH, eh]) => [a[0] + pH, a[1] + eh] as [number, number], [0, 0] as [number, number])
  return [s[0] / n, s[1] / n] as [number, number]
}

function DiagramSvg({
  d, active, onPick,
}: { d: EhPhDiagram; active: string | null; onPick: (id: string | null) => void }) {
  const o2 = useMemo(() => {
    const pts = [0, 2, 4, 6, 8, 10, 12, 14].map((pH) => `${xOf(pH).toFixed(1)},${yOf(waterOxygen(pH)).toFixed(1)}`)
    return `M${pts.join('L')}`
  }, [])
  const h2 = useMemo(() => {
    const pts = [0, 2, 4, 6, 8, 10, 12, 14].map((pH) => `${xOf(pH).toFixed(1)},${yOf(waterHydrogen(pH)).toFixed(1)}`)
    return `M${pts.join('L')}`
  }, [])

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Eh–pH diagram for ${d.system}`}
    >
      <rect x="0" y="0" width={W} height={H} fill="#0b1220" rx="12" />
      {/* clip plot */}
      <defs>
        <clipPath id="ehph-plot">
          <rect x={PAD.l} y={PAD.t} width={plotW} height={plotH} />
        </clipPath>
      </defs>
      <g clipPath="url(#ehph-plot)">
        {d.regions.map((r) => {
          const on = active === r.id
          return (
            <polygon
              key={r.id}
              points={poly(r.points)}
              fill={r.fill}
              fillOpacity={on ? 0.72 : active ? 0.28 : 0.48}
              stroke={on ? '#93D419' : '#1f2b45'}
              strokeWidth={on ? 2 : 1}
              className="cursor-pointer transition-[fill-opacity] duration-150"
              onClick={() => onPick(on ? null : r.id)}
            >
              <title>{r.label}</title>
            </polygon>
          )
        })}
        {d.regions.map((r) => {
          const [pH, eh] = centroid(r.points)
          if (pH < 0.4 || pH > 13.6 || eh < EH_MIN + 0.08 || eh > EH_MAX - 0.08) return null
          return (
            <text
              key={`${r.id}-lbl`}
              x={xOf(pH)}
              y={yOf(eh)}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="12"
              fontWeight="700"
              fill={active && active !== r.id ? '#64748b' : '#e2e8f0'}
              className="pointer-events-none select-none"
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
            >
              {r.label}
            </text>
          )
        })}
        <path d={o2} fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="5 4" />
        <path d={h2} fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="5 4" />
      </g>
      {/* axes */}
      <rect x={PAD.l} y={PAD.t} width={plotW} height={plotH} fill="none" stroke="#24324f" strokeWidth="1.5" />
      {[0, 2, 4, 6, 8, 10, 12, 14].map((pH) => (
        <g key={`x${pH}`}>
          <line x1={xOf(pH)} y1={PAD.t + plotH} x2={xOf(pH)} y2={PAD.t + plotH + 5} stroke="#64748b" />
          <text x={xOf(pH)} y={PAD.t + plotH + 18} textAnchor="middle" fontSize="11" fill="#94a3b8">{pH}</text>
        </g>
      ))}
      {[-1, -0.5, 0, 0.5, 1, 1.5].map((eh) => (
        <g key={`y${eh}`}>
          <line x1={PAD.l - 5} y1={yOf(eh)} x2={PAD.l} y2={yOf(eh)} stroke="#64748b" />
          <text x={PAD.l - 8} y={yOf(eh) + 3} textAnchor="end" fontSize="11" fill="#94a3b8">{eh.toFixed(1)}</text>
        </g>
      ))}
      <text x={PAD.l + plotW / 2} y={H - 8} textAnchor="middle" fontSize="12" fill="#94a3b8">pH</text>
      <text
        x={14}
        y={PAD.t + plotH / 2}
        textAnchor="middle"
        fontSize="12"
        fill="#94a3b8"
        transform={`rotate(-90 14 ${PAD.t + plotH / 2})`}
      >
        Eh / V vs SHE
      </text>
      <text x={PAD.l + 8} y={PAD.t + 14} fontSize="10" fill="#38bdf8">a · O₂ / H₂O</text>
      <text x={PAD.l + 8} y={yOf(waterHydrogen(1)) - 6} fontSize="10" fill="#94a3b8">b · H⁺ / H₂</text>
    </svg>
  )
}

function RegionCard({ r, on }: { r: EhPhRegion; on: boolean }) {
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${on ? 'border-[#93D419] bg-[#1d3a12]/40' : 'border-[#1f2b45] bg-[#111c33]'}`}>
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: r.fill }} />
        <span className="font-mono text-sm font-bold text-white">{r.label}</span>
        <span className="ml-auto text-[11px] text-slate-500">{KIND_LABEL[r.kind]}</span>
      </div>
      {r.note && <p className="mt-1.5 text-[12px] leading-snug text-slate-400">{r.note}</p>}
    </div>
  )
}

export default function EhPhBrowser() {
  const [id, setId] = useState(EHPH_DIAGRAMS[0].id)
  const [region, setRegion] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const d = EHPH_DIAGRAMS.find((x) => x.id === id) ?? EHPH_DIAGRAMS[0]
  const term = q.trim().toLowerCase()
  const list = EHPH_DIAGRAMS.filter((x) =>
    !term || `${x.metal} ${x.name} ${x.system} ${x.note} ${x.hydromet}`.toLowerCase().includes(term))

  function pickMetal(next: string) {
    setId(next)
    setRegion(null)
  }

  const activeRegion = d.regions.find((r) => r.id === region) ?? null

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search metals, e.g. copper, uranyl, amphoteric"
          aria-label="Search Eh–pH diagrams"
          className="h-11 w-full rounded-lg border border-[#1f2b45] bg-[#111c33] px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none lg:max-w-md"
        />
        <span className="text-xs text-slate-500 lg:ml-auto">{list.length} of {EHPH_DIAGRAMS.length} diagrams</span>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Metal">
        {list.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={x.id === d.id}
            onClick={() => pickMetal(x.id)}
            className={`h-9 min-w-[44px] rounded-full border px-3 text-sm font-bold ${
              x.id === d.id
                ? 'border-[#93D419] bg-[#1d3a12] text-[#93D419]'
                : 'border-[#1f2b45] text-slate-300 hover:text-white'
            }`}
          >
            {x.metal}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="text-sm text-slate-400">Nothing matches “{q}”. Tell us which metal to add next.</p>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
          <div className="overflow-hidden rounded-2xl border border-[#1f2b45] bg-[#0b1220]">
            <div className="flex flex-wrap items-center gap-2 border-b border-[#1f2b45] px-4 py-3">
              <h2 className="text-base font-bold text-white">{d.system}</h2>
              <span className="rounded-md bg-[#111c33] px-2 py-0.5 font-mono text-[11px] text-slate-400">
                {d.T} °C · {d.activity}
              </span>
              <span className="ml-auto text-[11px] text-slate-500">Click a field to highlight</span>
            </div>
            <div className="p-2 sm:p-3">
              <DiagramSvg d={d} active={region} onPick={setRegion} />
            </div>
          </div>

          <aside className="flex flex-col gap-4">
            <section className="rounded-2xl border border-[#1f2b45] bg-[#111c33] p-4">
              <div className="font-mono text-[11px] font-semibold tracking-wider text-[#93D419]">HYDROMET CONTEXT</div>
              <h3 className="mt-1 text-lg font-bold text-white">{d.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{d.hydromet}</p>
              <p className="mt-3 text-[13px] leading-relaxed text-slate-400">{d.note}</p>
            </section>

            {activeRegion && (
              <section className="rounded-2xl border border-[#2c4a1c] bg-[#111c33] p-4">
                <div className="font-mono text-[11px] font-semibold tracking-wider text-[#93D419]">SELECTED FIELD</div>
                <div className="mt-2">
                  <RegionCard r={activeRegion} on />
                </div>
              </section>
            )}

            <section>
              <h3 className="mb-2 text-sm font-bold text-white">Stability fields</h3>
              <div className="flex flex-col gap-2">
                {d.regions.map((r) => (
                  <button key={r.id} type="button" onClick={() => setRegion(region === r.id ? null : r.id)} className="text-left">
                    <RegionCard r={r} on={region === r.id} />
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </div>
      )}

      <p className="rounded-xl border border-[#1f2b45] bg-[#111c33]/60 px-4 py-3 text-[12px] leading-relaxed text-slate-500">
        Educational sketches for aqueous systems at {d.T} °C. Boundaries are approximate; complexing ligands (CN⁻, Cl⁻, SO₄²⁻, CO₃²⁻)
        shift fields. Use for orientation in leach / SX / EW discussions, not for detailed speciation design.
      </p>
    </div>
  )
}
