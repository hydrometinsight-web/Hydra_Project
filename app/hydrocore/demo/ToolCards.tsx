// Tool hub cards for the signed-in home page. The small charts are illustrations, not results.
const LINE = '#1f2b45'

function Mini({ kind }: { kind: 'mb' | 'sx' | 'kin' | 'ix' }) {
  const axes = <path d={`M20 120H270M20 120V10`} stroke={LINE} />
  if (kind === 'mb')
    return (
      <svg aria-hidden="true" viewBox="0 0 280 140" className="h-[120px] w-full">
        <rect x="20" y="50" width="60" height="40" rx="6" fill="none" stroke="#94a3b8" />
        <rect x="110" y="50" width="60" height="40" rx="6" fill="none" stroke="#38bdf8" />
        <rect x="200" y="50" width="60" height="40" rx="6" fill="none" stroke="#93D419" />
        <path d="M80 70H110M170 70H200" stroke="#93D419" strokeWidth="2" />
        <path d="M140 90V120H50V90" stroke="#38bdf8" strokeWidth="2" strokeDasharray="4 3" fill="none" />
        <path d="M230 50V20" stroke="#93D419" strokeWidth="2" />
      </svg>
    )
  if (kind === 'sx') {
    const pts = Array.from({ length: 41 }, (_, i) => `${20 + i * 6},${(120 - 100 * (1 - Math.exp(-i / 9))).toFixed(1)}`).join(' ')
    return (
      <svg aria-hidden="true" viewBox="0 0 280 140" className="h-[120px] w-full">
        {axes}
        <polyline points={pts} fill="none" stroke="#93D419" strokeWidth="2" />
        <path d="M20 120L250 30" stroke="#38bdf8" strokeWidth="2" />
        <path d="M200 50H140V74H90V94H55V108" stroke="#fff" strokeOpacity=".7" strokeWidth="1.5" fill="none" />
      </svg>
    )
  }
  if (kind === 'kin') {
    const a = Array.from({ length: 41 }, (_, i) => `${20 + i * 6},${(120 - 95 * (1 - Math.exp(-i / 8))).toFixed(1)}`).join(' ')
    const b = Array.from({ length: 41 }, (_, i) => `${20 + i * 6},${(120 - 70 * (1 - Math.exp(-i / 14))).toFixed(1)}`).join(' ')
    return (
      <svg aria-hidden="true" viewBox="0 0 280 140" className="h-[120px] w-full">
        {axes}
        <polyline points={a} fill="none" stroke="#f59e0b" strokeWidth="2" />
        <polyline points={b} fill="none" stroke="#f59e0b" strokeOpacity=".45" strokeWidth="2" />
      </svg>
    )
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 280 140" className="h-[120px] w-full">
      {axes}
      <path d="M20 118C120 118 140 116 160 100S190 30 210 22 260 18 270 18" fill="none" stroke="#a78bfa" strokeWidth="2" />
      <path d="M150 10V120" stroke="#a78bfa" strokeOpacity=".4" strokeDasharray="3 3" />
    </svg>
  )
}

const TOOLS = [
  { kind: 'mb', title: 'Mass balance', status: 'AVAILABLE', text: 'Draw a flowsheet, set how each unit splits flow and metal, and close the balance with recycles.', cta: 'Start a project ↓', href: '#projects', live: true },
  { kind: 'sx', title: 'SX staging', status: 'NEXT', text: 'Fit an extraction isotherm and get stage count and O/A from a McCabe-Thiele diagram.', cta: 'Coming next', live: false },
  { kind: 'kin', title: 'Leach kinetics', status: 'PLANNED', text: 'Fit shrinking-core or empirical models to lab leach data and compare them.', cta: 'Planned', live: false },
  { kind: 'ix', title: 'IX breakthrough', status: 'PLANNED', text: 'Estimate breakthrough and resin capacity from column test data.', cta: 'Planned', live: false },
] as const

export default function ToolCards() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {TOOLS.map((t) => {
        const badge =
          t.status === 'AVAILABLE' ? 'bg-[#1d3a12] text-[#93D419]' : t.status === 'NEXT' ? 'bg-[#3b2a0f] text-amber-300' : 'bg-[#1a2744] text-slate-400'
        const inner = (
          <>
            <div className="bg-[#0b1220] px-3 pt-2">
              <Mini kind={t.kind} />
            </div>
            <div className="flex flex-1 flex-col gap-2 p-5">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-white">{t.title}</span>
                <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${badge}`}>{t.status}</span>
              </div>
              <p className="text-[13px] leading-relaxed text-slate-400">{t.text}</p>
              <span className={`mt-auto pt-2 text-[13px] font-semibold ${t.live ? 'text-[#93D419]' : 'text-slate-500'}`}>{t.cta}</span>
            </div>
          </>
        )
        const cls = `flex flex-col overflow-hidden rounded-2xl border bg-[#111c33] ${t.live ? 'border-[#2c4a1c] hover:border-[#93D419]' : 'border-[#1f2b45]'}`
        return t.live ? (
          <a key={t.title} href={t.href} className={cls}>{inner}</a>
        ) : (
          <div key={t.title} className={cls} aria-disabled="true">{inner}</div>
        )
      })}
    </div>
  )
}
