import Link from 'next/link'
import { TOOLS } from '@/lib/hydrocore/tools'
import { LIBRARY } from '@/lib/hydrocore/library'
import VoteButton from './VoteButton'
import { ToolVersion } from './ui'

// Tool hub cards for the signed-in home page. The pictures are illustrations, not results.
const LINE = '#24324f'
const LBL = '#94a3b8'
// Plot frame: x 34..262, y 112..14 in a 280x140 box
const X0 = 34, X1 = 262, Y0 = 112, Y1 = 14
const px = (x: number) => X0 + x * (X1 - X0)
const py = (y: number) => Y0 - y * (Y0 - Y1)
const path = (f: (x: number) => number, n = 60) =>
  Array.from({ length: n + 1 }, (_, i) => `${i ? 'L' : 'M'}${px(i / n).toFixed(1)} ${py(f(i / n)).toFixed(1)}`).join('')

function Axes({ x, y }: { x: string; y: string }) {
  return (
    <>
      <path d={`M${X0} ${Y0}H${X1}M${X0} ${Y0}V${Y1}`} stroke={LINE} strokeWidth="1.5" />
      <text x={X1} y={Y0 + 14} fontSize="12" fill={LBL} textAnchor="end">{x}</text>
      <text x={X0 - 6} y={Y1 + 4} fontSize="12" fill={LBL} textAnchor="end">{y}</text>
    </>
  )
}

function Box({ x, y, w = 56, label, color }: { x: number; y: number; w?: number; label: string; color: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height="34" rx="6" fill="#111c33" stroke={color} strokeWidth="1.5" />
      <text x={x + w / 2} y={y + 21} fontSize="12" fontWeight="700" fill="#e2e8f0" textAnchor="middle">{label}</text>
    </g>
  )
}

function Mini({ slug }: { slug: string }) {
  const svg = (c: React.ReactNode) => <svg aria-hidden="true" viewBox="0 0 280 140" className="h-[120px] w-full">{c}</svg>
  switch (slug) {
    case 'project-economics':
      return svg(<>
        <path d={`M${X0} 70H${X1}M${X0} ${Y0 + 8}V${Y1}`} stroke={LINE} strokeWidth="1.5" />
        {[-34, -44, 12, 24, 32, 36, 38, 38].map((v, i) => <rect key={i} x={44 + i * 27} y={v < 0 ? 70 : 70 - v} width="16" height={Math.abs(v)} rx="2" fill={v < 0 ? '#94a3b8' : '#93D419'} fillOpacity=".8" />)}
        <text x={X1} y="86" fontSize="12" fill={LBL} textAnchor="end">years</text>
        <text x={X0 - 6} y={Y1 + 4} fontSize="12" fill={LBL} textAnchor="end">$</text>
      </>)
    case 'leach-kinetics':
      return svg(<>
        <Axes x="time" y="X" />
        <path d={path((x) => 0.92 * (1 - Math.exp(-x / 0.18)))} fill="none" stroke="#f59e0b" strokeWidth="2" />
        <path d={path((x) => 0.7 * (1 - Math.exp(-x / 0.35)))} fill="none" stroke="#f59e0b" strokeOpacity=".45" strokeWidth="2" />
        {[0.1, 0.25, 0.45, 0.7, 0.92].map((x) => <circle key={x} cx={px(x)} cy={py(0.92 * (1 - Math.exp(-x / 0.18)) + 0.02)} r="3" fill="#fff" />)}
      </>)
    default:
      return svg(<>
        <Axes x="bed volumes" y="C/C₀" />
        <path d={path((x) => 0.02 + 0.9 / (1 + Math.exp(-(x - 0.62) * 16)))} fill="none" stroke="#a78bfa" strokeWidth="2" />
        <path d={`M${px(0.5)} ${Y0}V${Y1 + 6}`} stroke="#a78bfa" strokeOpacity=".4" strokeDasharray="3 3" />
        <text x={px(0.48)} y={Y1 + 14} fontSize="12" fill="#a78bfa" textAnchor="end">breakthrough</text>
      </>)
  }
}

export type Votes = Record<string, { count: number; voted: boolean }>

const byslug = (slug: string) => TOOLS.find((t) => t.slug === slug)!
const FLOW_SIDE = ['pfd-pid']
const CALCULATORS = ['slurry', 'acid', 'ccd', 'ph', 'neutralisation', 'precipitation', 'cementation', 'sx-staging', 'ree-separation', 'electrowinning', 'project-economics'] // in circuit order

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-300">{children}</h2>
}

// 3D renders of our own equipment models, transparent background, 960 px wide
// A live tool: the whole card is the link. `fill` lets the picture, not the text, take up spare height.
function ToolCard({ t, fill = false }: { t: (typeof TOOLS)[number]; fill?: boolean }) {
  return (
    <Link href={t.href} className="group flex flex-col overflow-hidden rounded-2xl border border-[#2c4a1c] bg-[#111c33] hover:border-[#93D419] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#93D419]">
      <div className={`relative bg-[#0b1220] px-3 py-3 ${fill ? 'min-h-[234px] flex-1' : ''}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/hydrocore/tools/${t.slug}.webp`} alt="" className={`object-contain transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none ${fill ? 'absolute inset-3 h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)]' : 'h-[210px] w-full'}`} />
      </div>
      <div className={`flex flex-col gap-2 p-5 ${fill ? '' : 'flex-1'}`}>
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-white">{t.title}</span>
          <ToolVersion slug={t.slug} />
        </div>
        <p className="text-[13px] leading-relaxed text-slate-300">{t.text}</p>
        <span className="mt-auto pt-2 text-[13px] font-semibold text-[#93D419]">Open →</span>
      </div>
    </Link>
  )
}

// Mass balance is the core of HydroCore: a wide card that opens the projects page
function MassBalanceCard() {
  const t = byslug('mass-balance')
  return (
    <Link href={t.href} className="group flex flex-col overflow-hidden rounded-2xl border-2 border-[#93D419]/70 bg-[#111c33] hover:border-[#93D419] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#93D419] lg:col-span-2 lg:flex-row">
      <div className="flex items-center bg-[#0b1220] p-3 lg:w-[62%]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/hydrocore/tools/plant.webp" alt="" width={1753} height={944} className="h-auto w-full object-contain transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-white">Mass balance</span>
          <span className="rounded-full bg-[#93D419]/15 px-2 py-0.5 text-[11px] font-semibold text-[#93D419]">Core</span>
          <ToolVersion slug={t.slug} />
        </div>
        <p className="text-sm leading-relaxed text-slate-300">{t.text} Start a new flowsheet, open the Cu SX-EW example or continue an earlier project.</p>
        <span className="mt-auto pt-2 text-sm font-semibold text-[#93D419]">Open projects →</span>
      </div>
    </Link>
  )
}

export function PlannedCard({ t, vote }: { t: (typeof TOOLS)[number]; vote?: { count: number; voted: boolean } }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-dashed border-[#2a3a5c] bg-[#111c33]/60">
      <div className="bg-[#0b1220] px-3 pt-2 opacity-70">
        <Mini slug={t.slug} />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-white">{t.title}</span>
          <span className="rounded-full border border-[#2a3a5c] px-2 py-0.5 text-[11px] font-semibold text-slate-300">Planned</span>
        </div>
        <p className="text-[13px] leading-relaxed text-slate-300">{t.text}</p>
        <div className="mt-auto pt-2">
          <VoteButton slug={t.slug} initialCount={vote?.count || 0} initialVoted={!!vote?.voted} />
        </div>
      </div>
    </div>
  )
}

/** Signed-in home: tools grouped by what they are for, mass balance first. */
export default function ToolCards({ votes = {} }: { votes?: Votes }) {
  const planned = TOOLS.filter((t) => t.status === 'planned')
  return (
    <div className="flex flex-col gap-9">
      <section aria-labelledby="hc-sec-flow">
        <SectionLabel><span id="hc-sec-flow">Flowsheet &amp; design</span></SectionLabel>
        <div className="grid gap-4 lg:grid-cols-3">
          <MassBalanceCard />
          {FLOW_SIDE.map((s) => <ToolCard key={s} t={byslug(s)} fill />)}
        </div>
      </section>
      <section aria-labelledby="hc-sec-calc">
        <SectionLabel><span id="hc-sec-calc">Unit calculators</span></SectionLabel>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {CALCULATORS.map((s) => <ToolCard key={s} t={byslug(s)} />)}
        </div>
      </section>
      <div className="grid gap-9 xl:grid-cols-4 xl:gap-4">
        <section aria-labelledby="hc-sec-ref" className="flex flex-col xl:col-span-1">
          <SectionLabel><span id="hc-sec-ref">Reference</span></SectionLabel>
          <LibraryCard />
        </section>
        <section aria-labelledby="hc-sec-soon" className="flex flex-col xl:col-span-3">
          <SectionLabel><span id="hc-sec-soon">Coming soon · vote for the next tool</span></SectionLabel>
          <div className="grid flex-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {planned.map((t) => <PlannedCard key={t.slug} t={t} vote={votes[t.slug]} />)}
          </div>
        </section>
      </div>
    </div>
  )
}

// One card for the whole reference library; opens the library page.
export function LibraryCard() {
  const live = LIBRARY.filter((l) => l.status === 'available')
  const items = live.reduce((a, l) => a + (Number(l.count) || 0), 0)
  const tiles = [['Cu', 29], ['Ni', 28], ['Co', 27], ['Li', 3], ['Nd', 60], ['U', 92]] as const
  return (
    <Link href="/hydrocore/demo/library" className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-[#2c4a1c] bg-[#111c33] hover:border-[#93D419]">
      <div className="bg-[#0b1220] px-3 pt-2">
        <svg aria-hidden="true" viewBox="0 0 280 140" className="h-[120px] w-full">
          {tiles.map(([sym, z], i) => {
            const x = 32 + (i % 3) * 76
            const y = 14 + Math.floor(i / 3) * 60
            return (
              <g key={sym}>
                <rect x={x} y={y} width="64" height="50" rx="6" fill="#111c33" stroke={i === 4 ? '#38bdf8' : '#93D419'} strokeOpacity=".8" />
                <text x={x + 6} y={y + 13} fontSize="12" fill="#94a3b8">{z}</text>
                <text x={x + 32} y={y + 36} fontSize="18" fontWeight="700" textAnchor="middle" fill="#fff">{sym}</text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <span className="text-base font-bold text-white">Library</span>
        <p className="text-[13px] leading-relaxed text-slate-300">
          {items} reference items: {live.map((l) => l.title.toLowerCase()).join(', ')}.
        </p>
        <span className="mt-auto pt-2 text-[13px] font-semibold text-[#93D419]">Open →</span>
      </div>
    </Link>
  )
}
