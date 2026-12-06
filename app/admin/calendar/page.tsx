'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type Item = { kind: 'published' | 'scheduled' | 'event'; id: string; title: string; at: string; place?: string; href?: string }

const KIND = {
  published: { label: 'Published', cls: 'border-l-lime-500 bg-lime-50' },
  scheduled: { label: 'Scheduled', cls: 'border-l-sky-500 bg-sky-50' },
  event: { label: 'Event', cls: 'border-l-amber-500 bg-amber-50' },
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function CalendarPage() {
  const router = useRouter()
  const [items, setItems] = useState<Item[] | null>(null)
  const [weekOffset, setWeekOffset] = useState(0)

  useEffect(() => {
    fetch('/api/admin/calendar', { cache: 'no-store' }).then(async (r) => {
      if (r.status === 401) return router.push('/admin')
      setItems((await r.json()).items)
    })
  }, [router])

  const days = useMemo(() => {
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + weekOffset * 7) // Monday
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      return d
    })
  }, [weekOffset])

  const byDay = useMemo(() => {
    const m = new Map<string, Item[]>()
    for (const it of items || []) {
      const k = dayKey(new Date(it.at))
      m.set(k, [...(m.get(k) || []), it])
    }
    return m
  }, [items])

  const today = dayKey(new Date())
  const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="p-6 lg:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-extrabold text-gray-900">Calendar</h1>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={() => setWeekOffset((w) => w - 1)} className="rounded-lg border bg-white px-3 py-2 text-sm font-semibold">← Earlier</button>
          <button type="button" onClick={() => setWeekOffset(0)} className="rounded-lg border bg-white px-3 py-2 text-sm font-semibold">This week</button>
          <button type="button" onClick={() => setWeekOffset((w) => w + 1)} className="rounded-lg border bg-white px-3 py-2 text-sm font-semibold">Later →</button>
          <Link href="/admin/haberler/yeni" className="rounded-lg bg-[#0b1220] px-4 py-2 text-sm font-bold text-white">Schedule an article</Link>
        </div>
      </div>
      <div className="mt-3 flex gap-4 text-xs text-gray-600">
        {Object.entries(KIND).map(([k, v]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-sm border-l-4 ${v.cls}`} />
            {v.label}
          </span>
        ))}
        <span className="text-gray-400">LinkedIn posts are scheduled on LinkedIn and are not shown here.</span>
      </div>
      {!items ? (
        <div className="mt-10 h-10 w-10 animate-spin rounded-full border-b-2 border-[#93D419]" />
      ) : (
        <div className="mt-4 grid grid-cols-7 gap-2">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d} className="px-1 text-xs font-semibold uppercase tracking-wide text-gray-400">{d}</div>
          ))}
          {days.map((d) => {
            const k = dayKey(d)
            const list = byDay.get(k) || []
            return (
              <div key={k} className={`min-h-[140px] rounded-xl border bg-white p-2 ${k === today ? 'border-lime-500 ring-1 ring-lime-500' : 'border-gray-200'}`}>
                <div className={`text-xs font-semibold ${k === today ? 'text-lime-700' : 'text-gray-500'}`}>
                  {d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                </div>
                {list.map((it) => (
                  <Link
                    key={it.kind + it.id}
                    href={it.kind === 'event' ? `/admin/events/${it.id}` : `/admin/haberler/${it.id}`}
                    className={`mt-1.5 block rounded-md border-l-4 px-2 py-1.5 text-xs ${KIND[it.kind].cls}`}
                    title={it.title}
                  >
                    {it.kind !== 'event' && <span className="font-mono text-gray-500">{time(it.at)} </span>}
                    <span className="line-clamp-2 font-semibold text-gray-900">{it.title}</span>
                  </Link>
                ))}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
