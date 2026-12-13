'use client'

import { useMemo, useState } from 'react'

export interface AdminSubscriber {
  id: string
  email: string
  active: boolean
  confirmed?: boolean
  confirmedAt?: string | null
  createdAt: string
  updatedAt?: string
  source?: string | null
}

type Filter = 'all' | 'confirmed' | 'pending' | 'unsubscribed'

const statusOf = (s: AdminSubscriber): Exclude<Filter, 'all'> =>
  !s.active ? 'unsubscribed' : s.confirmed ? 'confirmed' : 'pending'

const BADGE: Record<Exclude<Filter, 'all'>, { label: string; cls: string }> = {
  confirmed: { label: 'Confirmed', cls: 'bg-green-100 text-green-800' },
  pending: { label: 'Awaiting confirmation', cls: 'bg-amber-100 text-amber-800' },
  unsubscribed: { label: 'Unsubscribed', cls: 'bg-gray-200 text-gray-700' },
}

const fmt = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '–'

export default function SubscribersPanel({
  subscribers,
  onChanged,
}: {
  subscribers: AdminSubscriber[]
  onChanged: () => void
}) {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [newConfirmed, setNewConfirmed] = useState(false)

  const counts = useMemo(() => {
    const c = { all: subscribers.length, confirmed: 0, pending: 0, unsubscribed: 0 }
    subscribers.forEach((s) => c[statusOf(s)]++)
    return c
  }, [subscribers])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return subscribers.filter(
      (s) => (filter === 'all' || statusOf(s) === filter) && (!needle || s.email.toLowerCase().includes(needle))
    )
  }, [subscribers, q, filter])

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id))

  async function call(method: 'POST' | 'PATCH' | 'DELETE', body: unknown) {
    const token = localStorage.getItem('adminToken')
    if (!token) return
    setBusy(true)
    setNotice(null)
    try {
      const res = await fetch('/api/admin/newsletter/subscribers', {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      setNotice({ ok: res.ok && !data.warning, text: data.message || data.error || (res.ok ? 'Done' : 'Something went wrong') })
      if (res.ok) {
        setSelected(new Set())
        onChanged()
      }
      return res.ok
    } catch {
      setNotice({ ok: false, text: 'Network error' })
      return false
    } finally {
      setBusy(false)
    }
  }

  const act = (ids: string[], action: 'unsubscribe' | 'reactivate' | 'resend') => call('PATCH', { ids, action })

  const remove = (ids: string[]) => {
    const list = subscribers.filter((s) => ids.includes(s.id)).map((s) => s.email)
    const msg =
      list.length === 1
        ? `Permanently delete ${list[0]}?\n\nThis erases the address and cannot be undone. Use "Unsubscribe" instead if you only want to stop sending.`
        : `Permanently delete ${list.length} subscribers?\n\nThis cannot be undone.`
    if (confirm(msg)) call('DELETE', { ids })
  }

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (await call('POST', { email: newEmail, confirmed: newConfirmed })) {
      setNewEmail('')
      setNewConfirmed(false)
      setShowAdd(false)
    }
  }

  function exportCsv() {
    const lines = [['email', 'status', 'source', 'subscribed', 'confirmed_at'].join(',')]
    rows.forEach((s) => lines.push([s.email, statusOf(s), s.source || '', s.createdAt, s.confirmedAt || ''].join(',')))
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `hydrometinsight-subscribers-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const toggle = (id: string) =>
    setSelected((prev) => {
      const n = new Set(prev)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  const sel = Array.from(selected)
  const btn = 'px-3 py-1.5 rounded-md text-sm font-medium border transition-colors disabled:opacity-50'

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search email…"
          className="flex-1 min-w-[200px] border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#93D419]"
        />
        <div className="flex rounded-md border border-gray-300 overflow-hidden text-sm">
          {(['all', 'confirmed', 'pending', 'unsubscribed'] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-2 ${filter === f ? 'bg-[#93D419] text-gray-900 font-semibold' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
            >
              {f === 'all' ? 'All' : f === 'pending' ? 'Pending' : f[0].toUpperCase() + f.slice(1)} ({counts[f]})
            </button>
          ))}
        </div>
        <button onClick={() => setShowAdd((v) => !v)} className={`${btn} border-[#93D419] text-gray-900 hover:bg-[#93D419]/20`}>
          + Add subscriber
        </button>
        <button onClick={exportCsv} disabled={!rows.length} className={`${btn} border-gray-300 text-gray-700 hover:bg-gray-50`}>
          Export CSV
        </button>
      </div>

      {showAdd && (
        <form onSubmit={add} className="mb-4 p-4 rounded-lg border border-gray-200 bg-gray-50 flex flex-wrap items-center gap-3">
          <input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="name@company.com"
            className="flex-1 min-w-[220px] border border-gray-300 rounded-md px-3 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={newConfirmed} onChange={(e) => setNewConfirmed(e.target.checked)} />
            Already gave consent (skip confirmation email)
          </label>
          <button type="submit" disabled={busy} className={`${btn} bg-[#93D419] border-[#93D419] text-gray-900`}>
            {newConfirmed ? 'Add' : 'Add & send confirmation'}
          </button>
        </form>
      )}

      {notice && (
        <div className={`mb-4 px-4 py-2 rounded-md text-sm ${notice.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {notice.text}
        </div>
      )}

      {/* Bulk actions */}
      {sel.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-gray-600 mr-2">{sel.length} selected</span>
          <button disabled={busy} onClick={() => act(sel, 'resend')} className={`${btn} border-gray-300 hover:bg-gray-50`}>
            Resend confirmation
          </button>
          <button disabled={busy} onClick={() => act(sel, 'unsubscribe')} className={`${btn} border-gray-300 hover:bg-gray-50`}>
            Unsubscribe
          </button>
          <button disabled={busy} onClick={() => act(sel, 'reactivate')} className={`${btn} border-gray-300 hover:bg-gray-50`}>
            Reactivate
          </button>
          <button disabled={busy} onClick={() => remove(sel)} className={`${btn} border-red-300 text-red-700 hover:bg-red-50`}>
            Delete
          </button>
        </div>
      )}

      {rows.length === 0 ? (
        <p className="text-gray-600 text-center py-8">No subscribers match.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="pl-4 py-3 w-8">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allSelected}
                    onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))}
                  />
                </th>
                {['Email', 'Status', 'Source', 'Subscribed', 'Confirmed', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {rows.map((s) => {
                const st = statusOf(s)
                return (
                  <tr key={s.id} className={selected.has(s.id) ? 'bg-lime-50' : ''}>
                    <td className="pl-4 py-3">
                      <input type="checkbox" aria-label={`Select ${s.email}`} checked={selected.has(s.id)} onChange={() => toggle(s.id)} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{s.email}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${BADGE[st].cls}`}>{BADGE[st].label}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">{s.source || '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">{fmt(s.createdAt)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">{fmt(s.confirmedAt)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-right text-sm">
                      <div className="flex justify-end gap-3">
                        {st === 'pending' && (
                          <button disabled={busy} onClick={() => act([s.id], 'resend')} className="text-lime-700 hover:underline">
                            Resend
                          </button>
                        )}
                        {st === 'unsubscribed' ? (
                          <button disabled={busy} onClick={() => act([s.id], 'reactivate')} className="text-lime-700 hover:underline">
                            Reactivate
                          </button>
                        ) : (
                          <button disabled={busy} onClick={() => act([s.id], 'unsubscribe')} className="text-gray-600 hover:underline">
                            Unsubscribe
                          </button>
                        )}
                        <button disabled={busy} onClick={() => remove([s.id])} className="text-red-600 hover:underline">
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
