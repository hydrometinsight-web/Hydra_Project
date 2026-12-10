import Link from 'next/link'
import { TOOLS } from '@/lib/hydrocore/tools'
import { LIBRARY } from '@/lib/hydrocore/library'

// Tool hub cards for the signed-in home page. The small charts are illustrations, not results.
const LINE = '#1f2b45'
const curve = (k: number, amp: number) => Array.from({ length: 41 }, (_, i) => `${20 + i * 6},${(120 - amp * (1 - Math.exp(-i / k))).toFixed(1)}`).join(' ')

function Mini({ slug }: { slug: string }) {
  const axes = <path d="M20 120H270M20 120V10" stroke={LINE} />
  const svg = (c: React.ReactNode) => <svg aria-hidden="true" viewBox="0 0 280 140" className="h-[110px] w-full">{c}</svg>
  switch (slug) {
    case 'mass-balance':
      return svg(<>
        <rect x="20" y="50" width="60" height="40" rx="6" fill="none" stroke="#94a3b8" />
        <rect x="110" y="50" width="60" height="40" rx="6" fill="none" stroke="#38bdf8" />
        <rect x="200" y="50" width="60" height="40" rx="6" fill="none" stroke="#93D419" />
        <path d="M80 70H110M170 70H200" stroke="#93D419" strokeWidth="2" />
        <path d="M140 90V120H50V90" stroke="#38bdf8" strokeWidth="2" strokeDasharray="4 3" fill="none" />
      </>)
    case 'sx-staging':
      return svg(<>{axes}<polyline points={curve(9, 100)} fill="none" stroke="#93D419" strokeWidth="2" /><path d="M20 120L250 30" stroke="#38bdf8" strokeWidth="2" /><path d="M200 50H140V74H90V94H55V108" stroke="#fff" strokeOpacity=".7" strokeWidth="1.5" fill="none" /></>)
    case 'electrowinning':
      return svg(<>
        <rect x="70" y="30" width="140" height="90" rx="6" fill="none" stroke="#94a3b8" />
        {[95, 125, 155, 185].map((x, i) => <path key={x} d={`M${x} 20V110`} stroke={i % 2 ? '#f59e0b' : '#cbd5e1'} strokeWidth="3" />)}
        <path d="M70 70H210" stroke="#93D419" strokeOpacity=".4" />
      </>)
    case 'neutralisation':
      return svg(<>{axes}<path d="M20 112C90 110 120 106 140 90S160 30 190 22 250 18 270 17" fill="none" stroke="#f472b6" strokeWidth="2" /><path d="M20 66H270" stroke="#f472b6" strokeOpacity=".35" strokeDasharray="3 3" /></>)
    case 'slurry':
      return svg(<>
        <path d="M80 25H200V115H80z" fill="none" stroke="#94a3b8" />
        <path d="M80 70H200V115H80z" fill="#94a3b8" fillOpacity=".18" />
        {[[100, 90], [130, 100], [160, 85], [185, 105], [115, 108], [145, 80]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill="#cbd5e1" />)}
      </>)
    case 'leach-kinetics':
      return svg(<>{axes}<polyline points={curve(8, 95)} fill="none" stroke="#f59e0b" strokeWidth="2" /><polyline points={curve(14, 70)} fill="none" stroke="#f59e0b" strokeOpacity=".45" strokeWidth="2" /></>)
    default:
      return svg(<>{axes}<path d="M20 118C120 118 140 116 160 100S190 30 210 22 260 18 270 18" fill="none" stroke="#a78bfa" strokeWidth="2" /></>)
  }
}

export default function ToolCards() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {TOOLS.map((t) => {
        const live = t.status === 'available'
        const inner = (
          <>
            <div className="bg-[#0b1220] px-3 pt-2"><Mini slug={t.slug} /></div>
            <div className="flex flex-1 flex-col gap-2 p-5">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-white">{t.title}</span>
                <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${live ? 'bg-[#1d3a12] text-[#93D419]' : 'bg-[#1a2744] text-slate-400'}`}>{live ? 'AVAILABLE' : 'PLANNED'}</span>
              </div>
              <p className="text-[13px] leading-relaxed text-slate-400">{t.text}</p>
              <span className={`mt-auto pt-2 text-[13px] font-semibold ${live ? 'text-[#93D419]' : 'text-slate-500'}`}>
                {!live ? 'Planned' : t.slug === 'mass-balance' ? 'Open projects →' : 'Open tool →'}
              </span>
            </div>
          </>
        )
        const cls = `flex flex-col overflow-hidden rounded-2xl border bg-[#111c33] ${live ? 'border-[#2c4a1c] hover:border-[#93D419]' : 'border-[#1f2b45]'}`
        return live ? <Link key={t.slug} href={t.href} className={cls}>{inner}</Link> : <div key={t.slug} className={cls} aria-disabled="true">{inner}</div>
      })}
      <LibraryCard />
    </div>
  )
}

// One card for the whole reference library; opens the library page.
function LibraryCard() {
  const live = LIBRARY.filter((l) => l.status === 'available')
  const items = live.reduce((a, l) => a + (Number(l.count) || 0), 0)
  const tiles = [['Cu', 29], ['Ni', 28], ['Co', 27], ['Li', 3], ['Nd', 60], ['U', 92]] as const
  return (
    <Link href="/hydrocore/demo/library" className="flex flex-col overflow-hidden rounded-2xl border border-[#2c4a1c] bg-[#111c33] hover:border-[#93D419]">
      <div className="bg-[#0b1220] px-3 pt-2">
        <svg aria-hidden="true" viewBox="0 0 280 140" className="h-[110px] w-full">
          {tiles.map(([sym, z], i) => {
            const x = 32 + (i % 3) * 76
            const y = 14 + Math.floor(i / 3) * 60
            return (
              <g key={sym}>
                <rect x={x} y={y} width="64" height="50" rx="6" fill="#111c33" stroke={i === 4 ? '#38bdf8' : '#93D419'} strokeOpacity=".8" />
                <text x={x + 6} y={y + 13} fontSize="9" fill="#94a3b8">{z}</text>
                <text x={x + 32} y={y + 36} fontSize="18" fontWeight="700" textAnchor="middle" fill="#fff">{sym}</text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-white">Library</span>
          <span className="ml-auto rounded-full bg-[#1d3a12] px-2 py-0.5 text-[11px] font-bold text-[#93D419]">{items} ITEMS</span>
        </div>
        <p className="text-[13px] leading-relaxed text-slate-400">
          Reference data for the tools: {live.map((l) => l.title.toLowerCase()).join(', ')}.
        </p>
        <span className="mt-auto pt-2 text-[13px] font-semibold text-[#93D419]">Open library →</span>
      </div>
    </Link>
  )
}
