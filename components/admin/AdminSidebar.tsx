'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  HiHome,
  HiChartBar,
  HiCollection,
  HiClipboardCheck,
  HiCalendar,
  HiMail,
  HiUserGroup,
  HiChatAlt,
  HiCurrencyDollar,
  HiDatabase,
  HiShieldCheck,
  HiLogout,
} from 'react-icons/hi'

type Badges = { approvals: number; waitlist: number; name: string; twoFactor: boolean }

const groups: { title: string; items: { href: string; label: string; icon: typeof HiHome; badge?: keyof Badges; exact?: boolean }[] }[] = [
  {
    title: 'Overview',
    items: [
      { href: '/admin/dashboard', label: 'Dashboard', icon: HiHome, exact: true },
      { href: '/admin/statistics', label: 'Analytics', icon: HiChartBar },
    ],
  },
  {
    title: 'Publish',
    items: [
      { href: '/admin/content', label: 'Content', icon: HiCollection },
      { href: '/admin/approvals', label: 'Approval queue', icon: HiClipboardCheck, badge: 'approvals' },
      { href: '/admin/calendar', label: 'Calendar', icon: HiCalendar },
    ],
  },
  {
    title: 'Audience',
    items: [
      { href: '/admin/newsletter', label: 'Newsletter', icon: HiMail },
      { href: '/admin/waitlist', label: 'HydroCore waitlist', icon: HiUserGroup, badge: 'waitlist' },
      { href: '/admin/yorumlar', label: 'Comments', icon: HiChatAlt },
    ],
  },
  { title: 'Business', items: [{ href: '/admin/sponsor', label: 'Sponsors', icon: HiCurrencyDollar }] },
  {
    title: 'System',
    items: [
      { href: '/admin/backups', label: 'Backups', icon: HiDatabase },
      { href: '/admin/security', label: 'Security', icon: HiShieldCheck },
    ],
  },
]

export default function AdminSidebar({ pathname, onLogout }: { pathname: string | null; onLogout: () => void }) {
  const [badges, setBadges] = useState<Badges | null>(null)

  useEffect(() => {
    fetch('/api/admin/badges', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setBadges(d))
      .catch(() => {})
  }, [pathname])

  const active = (href: string, exact?: boolean) => (exact ? pathname === href : pathname?.startsWith(href))
  const initials = (badges?.name || 'Admin')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <aside className="fixed left-0 top-0 flex h-full w-64 flex-col border-r border-gray-200 bg-white">
      <Link href="/admin/dashboard" className="flex items-center gap-2.5 px-5 pb-4 pt-5 text-[17px] font-extrabold text-gray-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0b1220]">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24">
            <path d="M7 4l12 8-12 8z" fill="none" stroke="#93D419" strokeWidth="3" strokeLinejoin="round" />
          </svg>
        </span>
        HydroMetInsight
      </Link>
      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Admin">
        {groups.map((g) => (
          <div key={g.title}>
            <div className="mx-3 mb-1.5 mt-4 font-mono text-[10.5px] uppercase tracking-[0.15em] text-gray-400">{g.title}</div>
            {g.items.map((it) => {
              const on = active(it.href, it.exact)
              const count = it.badge && badges ? (badges[it.badge] as number) : 0
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  aria-current={on ? 'page' : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                    on ? 'bg-lime-100 font-bold text-lime-900' : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <it.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  {it.label}
                  {count > 0 && (
                    <span className={`ml-auto rounded-full px-2 text-[11px] font-bold ${on ? 'bg-lime-600 text-white' : 'bg-gray-200 text-gray-700'}`}>
                      {count}
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-2.5 border-t border-gray-100 px-4 py-3">
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[#0b1220] text-xs font-extrabold text-[#93D419]">{initials}</span>
        <div className="min-w-0 flex-1 text-sm">
          <div className="truncate font-semibold text-gray-900">{badges?.name || 'Admin'}</div>
          <div className="text-xs text-gray-500">{badges ? (badges.twoFactor ? 'Admin · 2FA on' : 'Admin · 2FA off') : 'Admin'}</div>
        </div>
        <button type="button" onClick={onLogout} aria-label="Log out" title="Log out" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900">
          <HiLogout className="h-5 w-5" />
        </button>
      </div>
    </aside>
  )
}
