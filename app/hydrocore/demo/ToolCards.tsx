import Link from 'next/link'
import { TOOLS } from '@/lib/hydrocore/tools'
import { LIBRARY } from '@/lib/hydrocore/library'
import VoteButton from './VoteButton'

// Tool hub cards for the signed-in home page. The small charts are illustrations, not results.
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

// McCabe-Thiele steps between an isotherm and the operating line
function mccabe() {
  const iso = (x: number) => 0.95 * (1 - Math.exp(-x / 0.2))
  const inv = (y: number) => -0.2 * Math.log(1 - y / 0.95)
  const op = (x: number) => 0.98 * (x - 0.04)
  let x = 0.9
  let y = op(x)
  let d = `M${px(x).toFixed(1)} ${py(y).toFixed(1)}`
  for (let i = 0; i < 6 && x > 0.05; i++) {
    x = inv(y)
    d += `H${px(x).toFixed(1)}`
    y = Math.max(0, op(x))
    d += `V${py(y).toFixed(1)}`
  }
  return { iso, op, d }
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
    case 'mass-balance':
      return svg(<>
        <defs><marker id="ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8z" fill="#93D419" /></marker></defs>
        <path d="M8 57H24" stroke="#93D419" strokeWidth="2" markerEnd="url(#ar)" />
        <Box x={26} y={40} label="Leach" color="#94a3b8" />
        <path d="M82 57H104" stroke="#93D419" strokeWidth="2" markerEnd="url(#ar)" />
        <Box x={106} y={40} label="SX" color="#38bdf8" />
        <path d="M162 57H184" stroke="#93D419" strokeWidth="2" markerEnd="url(#ar)" />
        <Box x={186} y={40} label="EW" color="#93D419" />
        <path d="M242 57H270" stroke="#93D419" strokeWidth="2" markerEnd="url(#ar)" />
        <path d="M134 74V104H54V76" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" fill="none" />
        <text x="94" y="120" fontSize="12" fill={LBL} textAnchor="middle">raffinate recycle</text>
        <text x="256" y="48" fontSize="12" fill={LBL} textAnchor="middle">Cu</text>
      </>)
    case 'sx-staging': {
      const m = mccabe()
      return svg(<>
        <Axes x="aqueous [M]" y="org" />
        <path d={path(m.iso)} fill="none" stroke="#93D419" strokeWidth="2" />
        <path d={`M${px(0.04)} ${py(0)}L${px(0.97)} ${py(m.op(0.97))}`} stroke="#38bdf8" strokeWidth="1.5" />
        <path d={m.d} fill="none" stroke="#e2e8f0" strokeOpacity=".8" strokeWidth="1.3" />
        <text x={px(0.28)} y={py(0.9)} fontSize="12" fill="#93D419">isotherm</text>
        <text x={px(0.72)} y={py(0.5)} fontSize="12" fill="#38bdf8">O/A line</text>
      </>)
    }
    case 'electrowinning':
      return svg(<>
        <path d="M100 30H260" stroke="#f59e0b" strokeWidth="3" />
        <path d="M100 22H260" stroke="#cbd5e1" strokeWidth="3" />
        <path d="M106 46H254V118H106z" fill="#38bdf8" fillOpacity=".08" stroke="#94a3b8" strokeWidth="1.5" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const x = 122 + i * 19.5
          const anode = i % 2 === 0
          return <path key={i} d={`M${x} ${anode ? 30 : 22}V108`} stroke={anode ? '#f59e0b' : '#cbd5e1'} strokeWidth={anode ? 3 : 4} />
        })}
        <text x="92" y="34" fontSize="12" fill="#f59e0b" textAnchor="end">anode (+)</text>
        <text x="92" y="20" fontSize="12" fill="#cbd5e1" textAnchor="end">cathode (−)</text>
        <text x="92" y="84" fontSize="12" fill={LBL} textAnchor="end">Cu²⁺ + 2e⁻</text>
        <text x="92" y="98" fontSize="12" fill={LBL} textAnchor="end">→ Cu</text>
      </>)
    case 'neutralisation': {
      const ph = (x: number) => 0.1 + 0.8 / (1 + Math.exp(-(x - 0.55) * 18))
      return svg(<>
        <Axes x="reagent added" y="pH" />
        <path d={`M${X0} ${py(0.5)}H${X1}`} stroke="#f472b6" strokeOpacity=".35" strokeDasharray="3 3" />
        <path d={path(ph)} fill="none" stroke="#f472b6" strokeWidth="2" />
        <circle cx={px(0.55)} cy={py(0.5)} r="3.5" fill="#f472b6" />
        <text x={px(0.58)} y={py(0.5) + 14} fontSize="12" fill="#f472b6">end point</text>
      </>)
    }
    case 'pfd-pid':
      return svg(<>
        <rect x="14" y="10" width="252" height="120" fill="#f8fafc" fillOpacity=".06" stroke={LINE} strokeWidth="1" />
        <path d="M40 40V96H82V40" fill="none" stroke="#e2e8f0" strokeWidth="1.6" />
        <path d="M55 30H67V38H55zM61 38V80M53 78L61 82L69 78" fill="none" stroke="#e2e8f0" strokeWidth="1.2" />
        <path d="M82 86H108" stroke="#e2e8f0" strokeWidth="1.8" />
        <circle cx="120" cy="86" r="11" fill="none" stroke="#e2e8f0" strokeWidth="1.6" />
        <path d="M120 75H138V58H150" fill="none" stroke="#e2e8f0" strokeWidth="1.8" />
        <path d="M150 52L168 64V52L150 64Z" fill="none" stroke="#93D419" strokeWidth="1.5" />
        <path d="M159 58V44" stroke="#93D419" strokeWidth="1.2" /><path d="M151 44A8 7 0 0 1 167 44Z" fill="none" stroke="#93D419" strokeWidth="1.3" />
        <path d="M168 58H232V92" fill="none" stroke="#e2e8f0" strokeWidth="1.8" />
        <path d="M222 92H244L238 110H228Z" fill="none" stroke="#e2e8f0" strokeWidth="1.5" />
        <circle cx="196" cy="32" r="11" fill="none" stroke="#38bdf8" strokeWidth="1.4" /><path d="M185 32H207" stroke="#38bdf8" strokeWidth="1" />
        <text x="196" y="30" fontSize="6.5" fontWeight="700" fill="#38bdf8" textAnchor="middle">FIC</text>
        <path d="M196 43V58M159 37V36H185" fill="none" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 2" />
        <path d="M102 58L110 50L118 58L110 66Z" fill="none" stroke="#94a3b8" strokeWidth="1" /><text x="110" y="61" fontSize="7" fill="#94a3b8" textAnchor="middle">3</text>
        <path d="M196 112H264V128H196Z" fill="none" stroke={LINE} strokeWidth="1" />
      </>)
    case 'slurry':
      return svg(<>
        <path d="M95 18V112H185V18" fill="none" stroke="#94a3b8" strokeWidth="1.5" />
        <path d="M96 52H184V111H96z" fill="#38bdf8" fillOpacity=".12" />
        <path d="M96 84H184V111H96z" fill="#94a3b8" fillOpacity=".25" />
        {[[108, 98], [124, 104], [140, 94], [158, 102], [172, 96], [116, 90], [150, 106], [166, 88], [132, 72], [112, 66], [176, 64]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" fill="#cbd5e1" />
        ))}
        <path d="M192 52H202M192 84H202M192 111H202" stroke={LBL} />
        <text x="206" y="71" fontSize="12" fill={LBL}>liquid</text>
        <text x="206" y="101" fontSize="12" fill={LBL}>solids</text>
        <text x="88" y="68" fontSize="12" fill={LBL} textAnchor="end">SG 1.45</text>
        <text x="88" y="80" fontSize="12" fill={LBL} textAnchor="end">40 % w/w</text>
      </>)
    case 'acid':
      return svg(<>
        {([['chlorite', 1], ['calcite', 0.92], ['malachite', 0.66], ['biotite', 0.44], ['goethite', 0.16]] as const).map(([n, v], i) => (
          <g key={n}>
            <text x="88" y={26 + i * 24} fontSize="12" fill={LBL} textAnchor="end">{n}</text>
            <rect x="96" y={16 + i * 24} width={v * 150} height="13" rx="2" fill={n === 'malachite' ? '#93D419' : '#fbbf24'} fillOpacity=".85" />
          </g>
        ))}
      </>)
    case 'ccd':
      return svg(<>
        {[0, 1, 2].map((i) => {
          const x = 30 + i * 80
          return (
            <g key={i}>
              <path d={`M${x} 44H${x + 60}V58L${x + 30} 78L${x} 58Z`} fill="#2dd4bf" fillOpacity={0.3 - i * 0.11} stroke="#2dd4bf" strokeWidth="1.5" />
              {i < 2 && <path d={`M${x + 30} 78V96H${x + 70}V52H${x + 78}`} fill="none" stroke={LBL} strokeWidth="1.5" />}
              {i > 0 && <path d={`M${x + 12} 44V30H${x - 40}V42`} fill="none" stroke="#38bdf8" strokeWidth="1.5" />}
            </g>
          )
        })}
        <path d="M262 26V42M42 44V26H24" fill="none" stroke="#38bdf8" strokeWidth="1.5" transform="translate(-20 0)" />
        <path d="M220 78V104" stroke={LBL} strokeWidth="1.5" />
        <text x="242" y="20" fontSize="12" fill="#38bdf8" textAnchor="middle">wash</text>
        <text x="12" y="20" fontSize="12" fill="#38bdf8">PLS</text>
        <text x="220" y="120" fontSize="12" fill={LBL} textAnchor="middle">washed solids</text>
      </>)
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

type Votes = Record<string, { count: number; voted: boolean }>

const byslug = (slug: string) => TOOLS.find((t) => t.slug === slug)!
const FLOW_SIDE = ['pfd-pid']
const CALCULATORS = ['slurry', 'acid', 'ccd', 'neutralisation', 'sx-staging', 'electrowinning'] // in circuit order

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-300">{children}</h2>
}

// A live tool: the whole card is the link
function ToolCard({ t }: { t: (typeof TOOLS)[number] }) {
  return (
    <Link href={t.href} className="group flex flex-col overflow-hidden rounded-2xl border border-[#2c4a1c] bg-[#111c33] hover:border-[#93D419] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#93D419]">
      <div className="bg-[#0b1220] px-3 pt-2">
        <Mini slug={t.slug} />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <span className="text-base font-bold text-white">{t.title}</span>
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
    <Link href={t.href} className="flex flex-col overflow-hidden rounded-2xl border-2 border-[#93D419]/70 bg-[#111c33] hover:border-[#93D419] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#93D419] lg:col-span-2 lg:flex-row">
      <div className="bg-[#0b1220] px-3 pt-2 lg:flex lg:w-[46%] lg:items-center lg:py-4">
        <Mini slug="mass-balance" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-white">Mass balance</span>
          <span className="rounded-full bg-[#93D419]/15 px-2 py-0.5 text-[11px] font-semibold text-[#93D419]">Core</span>
        </div>
        <p className="text-sm leading-relaxed text-slate-300">{t.text} Start a new flowsheet, open the Cu SX-EW example or continue an earlier project.</p>
        <span className="mt-auto pt-2 text-sm font-semibold text-[#93D419]">Open projects →</span>
      </div>
    </Link>
  )
}

function PlannedCard({ t, vote }: { t: (typeof TOOLS)[number]; vote?: { count: number; voted: boolean } }) {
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
          {FLOW_SIDE.map((s) => <ToolCard key={s} t={byslug(s)} />)}
        </div>
      </section>
      <section aria-labelledby="hc-sec-calc">
        <SectionLabel><span id="hc-sec-calc">Unit calculators</span></SectionLabel>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
function LibraryCard() {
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
