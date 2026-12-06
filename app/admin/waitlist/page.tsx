'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'

type Entry = {
  id: string
  email: string
  product: string
  role: string | null
  interest: string | null
  source: string | null
  createdAt: string
}

const SOURCE_LABEL: Record<string, string> = {
  'hydrocore-hero': 'Page top',
  'hydrocore-footer': 'Page bottom',
}

function csvCell(v: string | null | undefined) {
  const s = v ?? ''
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export default function WaitlistAdminPage() {
  const router = useRouter()
  const [entries, setEntries] = useState<Entry[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const token = localStorage.getItem('adminToken')
    if (!token) {
      router.push('/admin')
      return
    }
    fetch('/api/admin/waitlist?product=hydrocore', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        if (res.status === 401) {
          router.push('/admin')
          return
        }
        const data = await res.json()
        setEntries(data.entries || [])
        setTotal(data.total || 0)
      })
      .catch(() => setError('Could not load the waitlist.'))
      .finally(() => setLoading(false))
  }, [router])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return entries
    return entries.filter((e) => [e.email, e.role, e.interest].some((v) => v?.toLowerCase().includes(q)))
  }, [entries, query])

  const stats = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 3600 * 1000
    return {
      week: entries.filter((e) => new Date(e.createdAt).getTime() >= weekAgo).length,
      withRole: entries.filter((e) => e.role).length,
      withInterest: entries.filter((e) => e.interest).length,
    }
  }, [entries])

  const downloadCsv = () => {
    const header = ['email', 'role', 'first_circuit', 'source', 'signed_up_utc']
    const rows = filtered.map((e) =>
      [e.email, e.role, e.interest, e.source, new Date(e.createdAt).toISOString()].map(csvCell).join(',')
    )
    const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `hydrocore-waitlist-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#93D419]" />
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">HydroCore Waitlist</h1>
          <p className="mt-1 text-sm text-gray-600">
            Signups from <a href="/hydrocore" target="_blank" className="text-lime-700 hover:underline">/hydrocore</a>. Kept separate from newsletter subscribers.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadCsv}
          disabled={!filtered.length}
          className="bg-[#93D419] text-gray-900 px-4 py-2 rounded-lg hover:bg-[#7fb315] transition-colors font-semibold disabled:opacity-50"
        >
          Download CSV
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total signups', value: total },
          { label: 'Last 7 days', value: stats.week },
          { label: 'Gave their role', value: stats.withRole },
          { label: 'Named a circuit', value: stats.withInterest },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-lg shadow-md p-4">
            <div className="text-sm text-gray-600">{s.label}</div>
            <div className="text-2xl font-bold text-gray-900">{s.value}</div>
          </div>
        ))}
      </div>

      {error && <p className="mb-4 text-red-700">{error}</p>}

      <div className="bg-white rounded-lg shadow-md">
        <div className="p-4 border-b border-gray-200">
          <label htmlFor="wl-search" className="sr-only">Search</label>
          <input
            id="wl-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search email, role or circuit"
            className="w-full md:w-80 border border-gray-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        {filtered.length === 0 ? (
          <p className="p-8 text-center text-gray-500">{entries.length ? 'No matches.' : 'No signups yet.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 text-left text-gray-600">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Email</th>
                  <th scope="col" className="px-4 py-3 font-medium">Role</th>
                  <th scope="col" className="px-4 py-3 font-medium">First circuit</th>
                  <th scope="col" className="px-4 py-3 font-medium">Where</th>
                  <th scope="col" className="px-4 py-3 font-medium">Signed up</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">
                      <a href={`mailto:${e.email}`} className="hover:text-lime-700">{e.email}</a>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{e.role || '—'}</td>
                    <td className="px-4 py-3 text-gray-700">{e.interest || '—'}</td>
                    <td className="px-4 py-3 text-gray-700">{(e.source && SOURCE_LABEL[e.source]) || e.source || '—'}</td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                      {new Date(e.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
