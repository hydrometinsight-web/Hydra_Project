import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { DEMO_COOKIE, demoInviteFromToken } from '@/lib/demoAuth'
import DemoLogin from './DemoLogin'
import DemoSignOut from './DemoSignOut'
import { Logo, Badge } from './ui'
import ToolCards from './ToolCards'
import ExampleButton from './ExampleButton'
import AppShell from './AppShell'
import { TOOLS } from '@/lib/hydrocore/tools'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const invite = await demoInviteFromToken(cookies().get(DEMO_COOKIE)?.value)
  return { title: { absolute: invite ? 'HydroCore' : 'Sign in · HydroCore' }, robots: { index: false, follow: false } }
}

function Flowsheet() {
  return (
    <svg
      role="img"
      aria-label="Example copper solvent extraction circuit: PLS feeds three extraction stages, loaded organic goes to two stripping stages, rich electrolyte goes to electrowinning"
      viewBox="0 0 680 250"
      className="w-full"
      fill="none"
      shapeRendering="geometricPrecision"
      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
    >
      <defs>
        <marker id="aq" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L8 4L0 8z" fill="#93D419" />
        </marker>
        <marker id="org" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L8 4L0 8z" fill="#38bdf8" />
        </marker>
      </defs>

      {/* section labels */}
      <g fontSize="12.5" fontWeight="600" letterSpacing="1.5" fill="#94a3b8">
        <text x="150" y="80">EXTRACTION</text>
        <text x="410" y="80">STRIPPING</text>
        <text x="604" y="80">EW</text>
      </g>
      <line x1="150" y1="86" x2="356" y2="86" stroke="#1f2b45" />
      <line x1="410" y1="86" x2="544" y2="86" stroke="#1f2b45" />

      {/* PLS tank */}
      <path d="M28 96h64v44a6 6 0 01-6 6H34a6 6 0 01-6-6z" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
      <path d="M30 116h60" stroke="#93D419" strokeOpacity="0.5" />
      <text x="60" y="166" fill="#e5e7eb" fontSize="14" textAnchor="middle">PLS</text>
      <text x="60" y="183" fill="#94a3b8" fontSize="12" textAnchor="middle">leach liquor</text>

      {/* aqueous: PLS into E1, out of E3 as raffinate */}
      <path d="M92 113H146" stroke="#93D419" strokeWidth="2" markerEnd="url(#aq)" />
      <path d="M212 113H222M284 113H294" stroke="#93D419" strokeWidth="2" />
      <path d="M356 122V212H270" stroke="#93D419" strokeWidth="2" markerEnd="url(#aq)" />
      <text x="262" y="216" fill="#94a3b8" fontSize="12" textAnchor="end">Raffinate → leach</text>

        <g>
          <rect x="150" y="96" width="22" height="34" rx="3" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
          <rect x="172" y="96" width="40" height="34" rx="3" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
          <line x1="172" y1="113" x2="212" y2="113" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 2" />
          <text x="181" y="148" fill="#cbd5e1" fontSize="12.5" textAnchor="middle">E1</text>
        </g>
        <g>
          <rect x="222" y="96" width="22" height="34" rx="3" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
          <rect x="244" y="96" width="40" height="34" rx="3" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
          <line x1="244" y1="113" x2="284" y2="113" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 2" />
          <text x="253" y="148" fill="#cbd5e1" fontSize="12.5" textAnchor="middle">E2</text>
        </g>
        <g>
          <rect x="294" y="96" width="22" height="34" rx="3" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
          <rect x="316" y="96" width="40" height="34" rx="3" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
          <line x1="316" y1="113" x2="356" y2="113" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 2" />
          <text x="325" y="148" fill="#cbd5e1" fontSize="12.5" textAnchor="middle">E3</text>
        </g>
        <g>
          <rect x="410" y="96" width="22" height="34" rx="3" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
          <rect x="432" y="96" width="40" height="34" rx="3" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
          <line x1="432" y1="113" x2="472" y2="113" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 2" />
          <text x="441" y="148" fill="#cbd5e1" fontSize="12.5" textAnchor="middle">S1</text>
        </g>
        <g>
          <rect x="482" y="96" width="22" height="34" rx="3" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
          <rect x="504" y="96" width="40" height="34" rx="3" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
          <line x1="504" y1="113" x2="544" y2="113" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 2" />
          <text x="513" y="148" fill="#cbd5e1" fontSize="12.5" textAnchor="middle">S2</text>
        </g>

      {/* organic loop */}
      <path d="M356 104H406" stroke="#38bdf8" strokeWidth="2" markerEnd="url(#org)" />
      <text x="381" y="96" fill="#38bdf8" fontSize="12" textAnchor="middle">loaded</text>
      <path d="M472 113H482" stroke="#38bdf8" strokeWidth="2" />
      <path d="M540 96V40H136V104H146" stroke="#38bdf8" strokeWidth="2" strokeDasharray="6 4" markerEnd="url(#org)" />
      <text x="352" y="34" fill="#38bdf8" fontSize="12" textAnchor="middle">Barren organic recycle</text>

      {/* electrolyte to EW and back */}
      <path d="M544 122H596" stroke="#93D419" strokeWidth="2" markerEnd="url(#aq)" />
      <path d="M616 148V196H530V134" stroke="#93D419" strokeWidth="2" strokeOpacity="0.55" markerEnd="url(#aq)" />
      <text x="573" y="214" fill="#94a3b8" fontSize="12" textAnchor="middle">Lean electrolyte</text>

      {/* EW cell with plates */}
      <rect x="600" y="96" width="60" height="52" rx="4" fill="#16213a" stroke="#64748b" strokeWidth="1.5" />
      <g stroke="#cbd5e1" strokeWidth="2">
        <line x1="614" y1="102" x2="614" y2="140" />
        <line x1="626" y1="102" x2="626" y2="140" stroke="#f59e0b" />
        <line x1="638" y1="102" x2="638" y2="140" />
        <line x1="650" y1="102" x2="650" y2="140" stroke="#f59e0b" />
      </g>
      <text x="630" y="168" fill="#e5e7eb" fontSize="14" textAnchor="middle">Cathode Cu</text>

      {/* legend */}
      <g fontSize="12" fill="#94a3b8">
        <line x1="28" y1="236" x2="48" y2="236" stroke="#93D419" strokeWidth="2" />
        <text x="54" y="239">Aqueous</text>
        <line x1="120" y1="236" x2="140" y2="236" stroke="#38bdf8" strokeWidth="2" />
        <text x="146" y="239">Organic</text>
      </g>
    </svg>
  )
}

type Recent = { id: string; name: string; kind: string; href: string; at: Date }

const ago = (d: Date) => {
  const m = Math.round((Date.now() - d.getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const days = Math.round(h / 24)
  if (days < 7) return `${days} d ago`
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

// Recent work for small screens (the sidebar lists it from lg up) and a first step for new users
function RecentWork({ items }: { items: Recent[] }) {
  return (
    <section aria-labelledby="hc-sec-recent" className={items.length ? 'lg:hidden' : undefined}>
      <h2 id="hc-sec-recent" className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-300">
        {items.length ? 'Continue where you left off' : 'Start here'}
      </h2>
      {items.length === 0 ? (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-[#2a3a5c] bg-[#111c33]/60 p-5">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-white">No projects yet</div>
            <p className="mt-1 text-[13px] text-slate-300">Open the worked copper example to see a closed balance, then change it or start your own.</p>
          </div>
          <ExampleButton className="inline-flex h-10 items-center rounded-lg bg-[#93D419] px-4 text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c] disabled:opacity-60" />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((r) => (
            <li key={r.id}>
              <Link href={r.href} className="flex items-center gap-3 rounded-2xl border border-[#1f2b45] bg-[#111c33] px-4 py-3.5 hover:border-[#93D419]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0b1220] text-[#93D419]" aria-hidden="true">
                  {r.kind === 'Flowsheet' ? (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h5v4H4zM15 14h5v4h-5zM9 8h4v8h2" /></svg>
                  ) : (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="1.5" /><path d="M7 15V9h3v6M14 12h4" /></svg>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-white">{r.name}</span>
                  <span className="block text-xs text-slate-300">{r.kind} · {ago(r.at)}</span>
                </span>
                <span className="text-[13px] font-semibold text-[#93D419]" aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const POINTS = [
  { title: 'SX staging', text: 'McCabe-Thiele and stage counts in minutes' },
  { title: 'Mass balance', text: 'Stream tables you can export to Excel' },
  { title: 'Built for hydromet', text: 'Leach, SX, IX and EW, not generic chemistry' },
]

export default async function HydroCoreDemoPage() {
  const invite = await demoInviteFromToken(cookies().get(DEMO_COOKIE)?.value)

  if (invite) {
    const [projects, drawings, calcs, voteRows, myVotes] = await Promise.all([
      prisma.demoProject.findMany({
        where: { inviteId: invite.id },
        orderBy: { updatedAt: 'desc' },
        select: { id: true, name: true, updatedAt: true },
      }),
      prisma.demoDrawing.findMany({
        where: { inviteId: invite.id },
        orderBy: { updatedAt: 'desc' },
        take: 3,
        select: { id: true, name: true, kind: true, updatedAt: true },
      }),
      prisma.demoCalc.findMany({ where: { inviteId: invite.id }, orderBy: { updatedAt: 'desc' }, take: 3, select: { id: true, name: true, tool: true, updatedAt: true } }).catch(() => []),
      prisma.demoToolVote.groupBy({ by: ['slug'], _count: { _all: true } }).catch(() => []),
      prisma.demoToolVote.findMany({ where: { inviteId: invite.id }, select: { slug: true } }).catch(() => []),
    ])
    const mine = new Set<string>((myVotes as { slug: string }[]).map((v) => v.slug))
    const votes: Record<string, { count: number; voted: boolean }> = {}
    for (const r of voteRows as unknown as { slug: string; _count: { _all: number } }[]) votes[r.slug] = { count: r._count._all, voted: mine.has(r.slug) }
    for (const s of Array.from(mine)) votes[s] ||= { count: 1, voted: true }
    const recent: Recent[] = [
      ...(projects as { id: string; name: string; updatedAt: Date }[]).slice(0, 3).map((p) => ({ id: p.id, name: p.name, kind: 'Flowsheet', href: `/hydrocore/demo/p/${p.id}`, at: p.updatedAt })),
      ...(drawings as { id: string; name: string; kind: string; updatedAt: Date }[]).map((d) => ({ id: d.id, name: d.name, kind: d.kind === 'pid' ? 'P&ID' : 'PFD', href: `/hydrocore/demo/d/${d.id}`, at: d.updatedAt })),
      ...(calcs as { id: string; name: string; tool: string; updatedAt: Date }[]).map((c) => ({ id: c.id, name: c.name, kind: TOOLS.find((t) => t.slug === c.tool)?.title ?? 'Calculation', href: `/hydrocore/demo/c/${c.id}`, at: c.updatedAt })),
    ]
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, 3)
    return (
      <AppShell label={invite.label} projects={projects}>
        <main className="mx-auto flex min-h-screen w-full max-w-none flex-col 2xl:px-14 gap-9 px-4 py-10 sm:px-6 lg:px-10">
          <div>
            <div className="font-mono text-xs font-semibold text-[#93D419]">HYDROCORE · PRIVATE PREVIEW</div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Pick a tool to start</h1>
            <p className="mt-2 max-w-2xl text-[15px] text-slate-300">
              Mass balance is the core of HydroCore. The calculators below work on their own today and will plug into the same flowsheet.
            </p>
          </div>
          <RecentWork items={recent} />
          <ToolCards votes={votes} />
          <section className="mt-auto rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5 sm:p-6">
            <h2 className="text-base font-bold">Help shape HydroCore</h2>
            <p className="mt-1 text-sm text-slate-300">Vote for a planned tool above, or tell us which circuit you want to model.</p>
            <a
              href="mailto:info@hydrometinsight.com?subject=HydroCore%20feedback"
              className="mt-4 inline-flex h-10 items-center rounded-lg border border-[#1f2b45] px-4 text-sm font-semibold hover:bg-white/5"
            >
              Send feedback
            </a>
          </section>
        </main>
      </AppShell>
    )
  }

  return (
    <div className="grid min-h-screen bg-[#0b1220] text-white lg:grid-cols-[1fr_560px]">
      <section
        className="relative flex flex-col gap-10 overflow-hidden border-b border-[#1f2b45] bg-[#111c33] px-6 py-8 sm:px-10 lg:border-b-0 lg:border-r lg:px-14 lg:py-10"
        style={{
          backgroundImage:
            'linear-gradient(rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.06) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      >
        <div className="relative flex items-center justify-between gap-4">
          <Logo />
          <Badge />
        </div>

        <div className="relative mx-auto hidden w-full max-w-[640px] flex-1 flex-col items-center justify-center gap-8 text-center lg:flex">
          <div className="flex flex-col items-center gap-5">
            <span className="rounded-full border border-[#93D419]/30 bg-[#93D419]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#93D419]">
              Process simulation · early access
            </span>
            <h2 className="text-[40px] font-semibold leading-[1.15] tracking-tight text-white">
              Process models for <span className="text-[#93D419]">hydrometallurgy</span>,<br />
              right in your browser.
            </h2>
            <p className="max-w-[520px] text-base leading-relaxed text-slate-400">
              Size solvent extraction circuits, check mass balances and compare flowsheet options without a desktop install.
            </p>
          </div>

          <div className="w-full overflow-hidden rounded-xl border border-[#1f2b45] bg-[#0b1220]/80 text-left shadow-2xl shadow-black/30">
            <div className="flex items-center justify-between border-b border-[#1f2b45] px-4 py-2.5">
              <span className="font-mono text-xs text-slate-400">Flowsheet · Cu SX circuit</span>
              <span className="flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                <span className="h-1.5 w-1.5 rounded-full bg-[#93D419]" aria-hidden="true" />
                Example
              </span>
            </div>
            <div className="px-5 py-4">
              <Flowsheet />
            </div>
          </div>

          <ul className="grid w-full grid-cols-3 gap-3 text-left">
            {POINTS.map((p) => (
              <li key={p.title} className="rounded-lg border border-[#1f2b45] bg-[#0b1220]/60 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#93D419" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                  {p.title}
                </div>
                <p className="mt-1.5 text-[13px] leading-snug text-slate-400">{p.text}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative hidden items-center justify-between font-mono text-xs text-slate-500 lg:flex">
          <span>Private preview · invited users only</span>
          <span>© {new Date().getFullYear()} HydroMetInsight</span>
        </div>
      </section>

      <main className="flex flex-col justify-center gap-7 px-6 py-10 sm:px-14">
        <div>
          <h1 className="text-[28px] font-bold">Sign in</h1>
          <p className="mt-2 text-[15px] text-slate-400">Enter the invite code we sent you.</p>
        </div>
        <DemoLogin />
        <div className="flex flex-wrap justify-between gap-2 text-sm text-slate-400">
          <span>
            No code?{' '}
            <Link href="/hydrocore" className="font-semibold text-white hover:underline">
              Join the waitlist
            </Link>
          </span>
          <a href="mailto:info@hydrometinsight.com?subject=HydroCore%20invite%20code" className="hover:text-white">
            Lost your code?
          </a>
        </div>
        <div className="flex items-center gap-2 border-t border-[#1f2b45] pt-5 text-xs text-slate-400">
          <span className="h-2 w-2 rounded-full bg-green-500" aria-hidden="true" />
          Private preview ·{' '}
          <Link href="/" className="hover:text-white">
            Back to hydrometinsight.com
          </Link>
        </div>
      </main>
    </div>
  )
}
