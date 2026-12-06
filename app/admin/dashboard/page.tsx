'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { HiPlus, HiCalendar } from 'react-icons/hi'

type Dash = {
  user: { name: string; twoFactor: boolean }
  kpis: {
    visitors: number
    visitorsPrev: number
    views: number
    series: { day: string; views: number; visitors: number }[]
    subscribers: number
    subscribersNew: number
    waitlist: number
    waitlistNew: number
    approvalQueue: number
  }
  recent: { id: string; title: string; category: string | null; date: string; status: 'live' | 'scheduled' | 'draft'; views: number | null }[]
  comingUp: { kind: 'article' | 'event'; id: string; title: string; at: string; place?: string }[]
  topPages: { path: string; views: number }[]
  sources: { name: string; share: number }[]
  health: { twoFactor: boolean; lastBackup: string | null; approvalLastSync: string | null; scheduledCount: number }
}

const SOURCE_COLORS: Record<string, string> = {
  Google: '#65a30d',
  LinkedIn: '#0a66c2',
  Direct: '#6b7280',
  'Other search': '#a3e635',
  'Other social': '#38bdf8',
  'Other sites': '#d1d5db',
}

function Spark({ values, color }: { values: number[]; color: string }) {
  const w = 120
  const h = 34
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const pts = values.map((v, i) => `${(i * w) / Math.max(values.length - 1, 1)},${h - 2 - ((v - min) / (max - min || 1)) * (h - 6)}`).join(' ')
  return (
    <svg aria-hidden="true" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const fmtDay = (iso: string) => {
  const d = new Date(iso)
  return { day: d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }), time: d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) }
}
const ago = (iso: string | null) => {
  if (!iso) return null
  const h = Math.round((Date.now() - Date.parse(iso)) / 3600_000)
  return h < 1 ? 'just now' : h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`
}

function Card({ title, link, children }: { title: string; link?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5">
      <div className="flex items-center">
        <h2 className="text-base font-bold text-gray-900">{title}</h2>
        {link && (
          <Link href={link.href} className="ml-auto text-sm font-semibold text-lime-700 hover:text-lime-800">
            {link.label} →
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

export default function DashboardPage() {
  const router = useRouter()
  const [d, setD] = useState<Dash | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    fetch('/api/admin/dashboard', { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) return router.push('/admin')
        if (!r.ok) throw new Error()
        setD(await r.json())
      })
      .catch(() => setErr('Could not load the dashboard.'))
  }, [router])

  if (err) return <p className="p-8 text-red-700">{err}</p>
  if (!d) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-[#93D419]" />
      </div>
    )
  }

  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const first = d.user.name.split(' ')[0]
  const delta = d.kpis.visitorsPrev ? Math.round(((d.kpis.visitors - d.kpis.visitorsPrev) / d.kpis.visitorsPrev) * 100) : null
  const visitorSeries = d.kpis.series.map((s) => s.visitors)
  const maxTop = Math.max(...d.topPages.map((p) => p.views), 1)
  const backupAge = d.health.lastBackup ? (Date.now() - Date.parse(d.health.lastBackup)) / 3600_000 : null

  const kpis = [
    {
      label: 'Visitors · 7 days',
      value: d.kpis.visitors.toLocaleString('en-GB'),
      sub: delta === null ? `${d.kpis.views.toLocaleString('en-GB')} page views` : `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% vs previous week`,
      color: delta !== null && delta < 0 ? '#dc2626' : '#65a30d',
      spark: visitorSeries,
      href: '/admin/statistics',
    },
    { label: 'Newsletter subscribers', value: d.kpis.subscribers, sub: `+${d.kpis.subscribersNew} this week`, color: '#65a30d', href: '/admin/newsletter' },
    { label: 'HydroCore waitlist', value: d.kpis.waitlist, sub: `+${d.kpis.waitlistNew} this week`, color: '#0284c7', href: '/admin/waitlist' },
    {
      label: 'Approval queue',
      value: d.kpis.approvalQueue,
      sub: d.health.approvalLastSync ? `sheet synced ${ago(d.health.approvalLastSync)}` : 'sheet not connected yet',
      color: d.kpis.approvalQueue ? '#b45309' : '#65a30d',
      href: '/admin/approvals',
    },
  ]

  const badge = (s: 'live' | 'scheduled' | 'draft') =>
    ({
      live: 'bg-green-100 text-green-800',
      scheduled: 'bg-sky-100 text-sky-800',
      draft: 'bg-gray-100 text-gray-700',
    })[s]

  const health = [
    { ok: d.health.twoFactor, label: 'Two-factor sign-in', note: d.health.twoFactor ? 'on' : 'off: turn it on', href: '/admin/security' },
    {
      ok: backupAge !== null && backupAge < 36,
      label: 'Database backup',
      note: d.health.lastBackup ? `last ${ago(d.health.lastBackup)}` : 'none yet',
      href: '/admin/backups',
    },
    { ok: !!d.health.approvalLastSync, label: 'Approval sheet sync', note: d.health.approvalLastSync ? ago(d.health.approvalLastSync)! : 'not connected', href: '/admin/approvals' },
    { ok: true, label: 'Scheduled articles', note: `${d.health.scheduledCount} queued`, href: '/admin/calendar' },
  ]

  return (
    <div className="p-6 lg:p-8">
      <div className="flex flex-wrap items-center gap-4">
        <div>
          <div className="text-sm text-gray-500">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <h1 className="mt-0.5 text-3xl font-extrabold text-gray-900">
            {greet}, {first}
          </h1>
        </div>
        <div className="ml-auto flex gap-2.5">
          <Link href="/admin/calendar" className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 hover:border-gray-400">
            <HiCalendar className="h-4 w-4" />
            Calendar
          </Link>
          <Link href="/admin/haberler/yeni" className="inline-flex items-center gap-2 rounded-xl bg-[#0b1220] px-4 py-2.5 text-sm font-bold text-white hover:bg-black">
            <HiPlus className="h-4 w-4 text-[#93D419]" />
            New article
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className="rounded-xl border border-gray-200 bg-white p-4 transition hover:border-gray-300">
            <div className="text-sm text-gray-500">{k.label}</div>
            <div className="mt-1.5 flex items-end justify-between gap-2">
              <div>
                <div className="text-3xl font-extrabold tracking-tight text-gray-900">{k.value}</div>
                <div className="mt-0.5 text-xs font-semibold" style={{ color: k.color }}>
                  {k.sub}
                </div>
              </div>
              {k.spark && <Spark values={k.spark} color={k.color} />}
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_380px]">
        <Card title="Recent content" link={{ href: '/admin/content', label: 'All content' }}>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-400">
                  <th scope="col" className="py-1.5 font-medium">Title</th>
                  <th scope="col" className="font-medium">Category</th>
                  <th scope="col" className="font-medium">Date</th>
                  <th scope="col" className="text-right font-medium">Views (30d)</th>
                  <th scope="col" className="text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {d.recent.map((r) => (
                  <tr key={r.id} className="border-t border-gray-100">
                    <td className="max-w-[420px] truncate py-2.5 pr-3 font-semibold">
                      <Link href={`/admin/haberler/${r.id}`} className="hover:text-lime-700">
                        {r.title}
                      </Link>
                    </td>
                    <td className="pr-3 text-gray-500">{r.category || '—'}</td>
                    <td className="whitespace-nowrap pr-3 text-gray-500">{fmtDate(r.date)}</td>
                    <td className="text-right font-mono">{r.views ?? '—'}</td>
                    <td className="text-right">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${badge(r.status)}`}>{r.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Coming up" link={{ href: '/admin/calendar', label: 'Calendar' }}>
          {d.comingUp.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">Nothing scheduled. Schedule an article from the editor.</p>
          ) : (
            <ul className="mt-1">
              {d.comingUp.map((c) => {
                const t = fmtDay(c.at)
                return (
                  <li key={c.kind + c.id} className="flex gap-3 border-t border-gray-100 py-2.5 first:border-t-0">
                    <div className="w-16 flex-none font-mono text-xs text-gray-500">
                      {t.day}
                      <br />
                      {c.kind === 'article' ? t.time : ''}
                    </div>
                    <div className="min-w-0 text-sm font-semibold">
                      <div className="truncate">{c.title}</div>
                      <div className={`text-xs font-medium ${c.kind === 'article' ? 'text-sky-700' : 'text-lime-700'}`}>
                        {c.kind === 'article' ? 'Scheduled article' : `Event${c.place ? ' · ' + c.place : ''}`}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-[1fr_1fr_380px]">
        <Card title="Top pages · 7 days" link={{ href: '/admin/statistics', label: 'Analytics' }}>
          {d.topPages.length === 0 && <p className="mt-4 text-sm text-gray-500">No views recorded this week.</p>}
          {d.topPages.map((p) => (
            <div key={p.path} className="mt-3 text-sm">
              <div className="flex gap-3">
                <span className="truncate">{p.path}</span>
                <span className="ml-auto font-mono">{p.views}</span>
              </div>
              <div className="mt-1 h-1.5 rounded bg-gray-100">
                <div className="h-1.5 rounded bg-lime-500" style={{ width: `${(p.views / maxTop) * 100}%` }} />
              </div>
            </div>
          ))}
        </Card>
        <Card title="Where readers come from">
          {d.sources.map((s) => (
            <div key={s.name} className="mt-3 flex items-center gap-2.5 text-sm">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SOURCE_COLORS[s.name] || '#d1d5db' }} />
              {s.name}
              <span className="ml-auto font-mono">{s.share}%</span>
            </div>
          ))}
          <p className="mt-3 text-xs text-gray-400">Share of page views, last 7 days.</p>
        </Card>
        <Card title="Site health">
          <ul className="mt-1">
            {health.map((h) => (
              <li key={h.label}>
                <Link href={h.href} className="flex items-center gap-2.5 py-2 text-sm hover:text-lime-700">
                  <span
                    aria-hidden="true"
                    className={`flex h-[18px] w-[18px] items-center justify-center rounded-full text-[11px] font-extrabold text-white ${h.ok ? 'bg-lime-500' : 'bg-amber-500'}`}
                  >
                    {h.ok ? '✓' : '!'}
                  </span>
                  {h.label}
                  <span className="ml-auto text-xs text-gray-500">{h.note}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
