import Link from 'next/link'
import Image from 'next/image'
import { Logo, Badge } from './ui'
import DemoSignOut from './DemoSignOut'
import { prisma } from '@/lib/prisma'
import { TOOLS } from '@/lib/hydrocore/tools'
import { currentDemoInvite } from '@/lib/demoAuth'
import { sanitizeSettings, initials } from '@/lib/hydrocore/settings'
import './hc-light.css'

type P = { id: string; name: string; updatedAt: Date }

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

/** Signed-in layout: projects and tools in a left column, the page on the right. */
export default async function AppShell({ label, projects, active, compact = false, children }: { label: string; projects: P[]; active?: string; compact?: boolean; children: React.ReactNode }) {
  const invite = await currentDemoInvite().catch(() => null)
  const st = sanitizeSettings(invite?.settings)
  const who = st.name || label
  const sub = st.name ? [st.role, st.company].filter(Boolean).join(' · ') || label : 'Set up your profile'
  const onSettings = active === 'settings'
  // Last five flowsheets and drawings for the sidebar
  const drawings = !compact && invite
    ? ((await prisma.demoDrawing
        .findMany({ where: { inviteId: invite.id }, orderBy: { updatedAt: 'desc' }, take: 5, select: { id: true, name: true, kind: true, updatedAt: true } })
        .catch(() => [])) as { id: string; name: string; kind: string; updatedAt: Date }[])
    : []
  const recent = [
    ...projects.slice(0, 5).map((p) => ({ id: p.id, name: p.name, kind: 'Flowsheet', href: `/hydrocore/demo/p/${p.id}`, at: new Date(p.updatedAt) })),
    ...drawings.map((d) => ({ id: d.id, name: d.name, kind: d.kind === 'pid' ? 'P&ID' : 'PFD', href: `/hydrocore/demo/d/${d.id}`, at: new Date(d.updatedAt) })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 5)
  return (
    <div data-hc-root className={`flex min-h-screen bg-[#0b1220] text-white ${st.theme === 'light' ? 'hc-light' : ''}`}>
      {compact ? (
        <aside aria-label="HydroCore" className="sticky top-0 hidden h-screen w-16 shrink-0 flex-col items-center gap-2 border-r border-[#1f2b45] bg-[#0b1220] py-4 lg:flex">
          <Link href="/hydrocore/demo" title="HydroCore home" className="mb-3 rounded-lg p-1 hover:bg-white/5">
            <Image src="/logo1.png" alt="HydroCore home" width={32} height={32} className="h-8 w-8 object-contain" />
          </Link>
          <Link href="/hydrocore/demo" title="All tools" aria-label="All tools" className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
          </Link>
          <Link href="/hydrocore/demo/library" title="Library" aria-label="Library" className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5z" /><path d="M4 19.5A2.5 2.5 0 006.5 22H20v-5" /></svg>
          </Link>
          <Link href="/hydrocore/demo/settings" title={`${who} · Settings`} aria-label="Settings" className="mt-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#1d3a12] text-xs font-bold text-[#93D419] hover:ring-2 hover:ring-[#93D419]/40">
            {initials(st, label)}
          </Link>
        </aside>
      ) : (
      <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-[#1f2b45] bg-[#0b1220] lg:flex">
        <div className="flex items-center gap-2 px-4 py-4">
          <Logo />
        </div>
        <div className="px-4"><Badge /></div>
        <nav aria-label="HydroCore" className="mt-6 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2">
          {[
            { key: 'home', href: '/hydrocore/demo', label: 'Home', icon: <path d="M3 11l9-7 9 7M5 10v10h14V10" /> },
            { key: 'mass-balance', href: '/hydrocore/demo/tools/mass-balance', label: 'Projects', count: projects.length, icon: <path d="M4 6h5v4H4zM15 14h5v4h-5zM9 8h4v8h2" /> },
            { key: 'pfd-pid', href: '/hydrocore/demo/tools/pfd-pid', label: 'Drawings', icon: <><rect x="3" y="4" width="18" height="16" rx="1.5" /><path d="M7 15V9h3v6M14 12h4" /></> },
            { key: 'library', href: '/hydrocore/demo/library', label: 'Library', icon: <><path d="M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5z" /><path d="M4 19.5A2.5 2.5 0 006.5 22H20v-5" /></> },
          ].map((n) => {
            const on = (active || 'home') === n.key
            return (
              <Link
                key={n.key}
                href={n.href}
                aria-current={on ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold ${on ? 'bg-[#1a2744] text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}
              >
                <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={on ? '#93D419' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{n.icon}</svg>
                <span className="flex-1">{n.label}</span>
                {n.count !== undefined && <span className="text-xs font-normal text-slate-400">{n.count}</span>}
              </Link>
            )
          })}
          <div className="mt-6 px-3 pb-2 text-[11px] font-bold tracking-widest text-slate-400">CONTINUE</div>
          {recent.length === 0 ? (
            <p className="px-3 text-xs text-slate-400">Your flowsheets and drawings will show here.</p>
          ) : (
            recent.map((r) => (
              <Link key={r.id} href={r.href} className="group flex items-center gap-2.5 rounded-lg px-3 py-1.5 hover:bg-white/5">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${r.kind === 'Flowsheet' ? 'bg-[#93D419]' : 'bg-[#38bdf8]'}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] text-slate-200 group-hover:text-white">{r.name}</span>
                  <span className="block text-[11px] text-slate-400">{r.kind} · {ago(r.at)}</span>
                </span>
              </Link>
            ))
          )}
          <div className="mt-6 px-3 pb-2 text-[11px] font-bold tracking-widest text-slate-400">CALCULATORS</div>
          {TOOLS.filter((t) => t.status === 'available' && !['mass-balance', 'pfd-pid'].includes(t.slug)).map((t) => (
            <Link
              key={t.slug}
              href={t.href}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13px] ${active === t.slug ? 'bg-[#1a2744] text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}
            >
              <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: t.color }} aria-hidden="true" />
              {t.title}
            </Link>
          ))}
          <a href="mailto:info@hydrometinsight.com?subject=HydroCore%20feedback" className="mb-3 mt-auto flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-slate-300 hover:bg-white/5 hover:text-white">
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /></svg>
            Send feedback
          </a>
        </nav>
        <div className="border-t border-[#1f2b45] p-2">
          <Link
            href="/hydrocore/demo/settings"
            className={`flex items-center gap-2.5 rounded-lg px-2 py-2 ${onSettings ? 'bg-[#1a2744]' : 'hover:bg-white/5'}`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1d3a12] text-xs font-bold text-[#93D419]">{initials(st, label)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-slate-200">{who}</span>
              <span className="block truncate text-[11px] text-slate-500">{sub}</span>
            </span>
            <svg aria-label="Settings" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
            </svg>
          </Link>
        </div>
      </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-[#1f2b45] bg-[#111c33] px-4 py-3 lg:hidden">
          <Logo />
          <Link href="/hydrocore/demo/settings" className="ml-auto text-sm text-slate-300 hover:text-white">Settings</Link>
          <DemoSignOut />
        </header>
        {children}
      </div>
    </div>
  )
}
