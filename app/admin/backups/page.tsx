'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

type Backup = { pathname: string; size: number; uploadedAt: string }

export default function BackupsPage() {
  const router = useRouter()
  const [backups, setBackups] = useState<Backup[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const load = async () => {
    const r = await fetch('/api/admin/backups', { cache: 'no-store' })
    if (r.status === 401) return router.push('/admin')
    setBackups((await r.json()).backups || [])
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const backupNow = async () => {
    setBusy(true)
    setErr('')
    setMsg('')
    try {
      const r = await fetch('/api/admin/backups', { method: 'POST' })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Backup failed')
      const total = d.counts ? Object.values(d.counts as Record<string, number>).reduce((a, b) => a + b, 0) : 0
      setMsg(`Backup created: ${total.toLocaleString('en-GB')} rows, ${(d.size / 1024).toFixed(0)} KB.`)
      load()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Backup failed')
    } finally {
      setBusy(false)
    }
  }

  const label = (p: string) => (p.includes('-manual') ? 'Manual' : 'Daily')

  return (
    <div className="p-6 lg:p-8 max-w-4xl">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900">Backups</h1>
          <p className="mt-1 text-sm text-gray-600">
            Every night at about 04:17 (Madrid) the database is copied, encrypted and stored. Copies are kept for 30 days.
          </p>
        </div>
        <button type="button" onClick={backupNow} disabled={busy} className="ml-auto rounded-lg bg-[#93D419] px-4 py-2 font-semibold text-gray-900 hover:bg-[#7fb315] disabled:opacity-50">
          {busy ? 'Backing up…' : 'Back up now'}
        </button>
      </div>
      {msg && <p role="status" className="mt-4 rounded-lg border border-lime-200 bg-lime-50 p-3 text-sm text-lime-900">{msg}</p>}
      {err && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</p>}

      <div className="mt-6 rounded-xl border border-gray-200 bg-white">
        {!backups ? (
          <p className="p-6 text-gray-500">Loading…</p>
        ) : backups.length === 0 ? (
          <p className="p-6 text-gray-500">No backups yet. Click “Back up now” to make the first one.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Created</th>
                <th scope="col" className="px-4 py-3 font-medium">Type</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Size</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">File</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {backups.map((b) => (
                <tr key={b.pathname}>
                  <td className="px-4 py-3">{new Date(b.uploadedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td className="px-4 py-3 text-gray-600">{label(b.pathname)}</td>
                  <td className="px-4 py-3 text-right font-mono">{(b.size / 1024).toFixed(0)} KB</td>
                  <td className="px-4 py-3 text-right">
                    <a href={`/api/admin/backups/download?p=${encodeURIComponent(b.pathname)}`} className="font-semibold text-lime-700 hover:underline">
                      Download JSON
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="mt-6 rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-700">
        <h2 className="font-bold text-gray-900">What is in a backup</h2>
        <p className="mt-1">
          Articles, TechInsights, events, categories, tags, comments, contact messages, newsletter subscribers and campaigns, the HydroCore
          waitlist, sponsors, approval-sheet rows and analytics. Passwords, two-factor secrets and sign-in records are not included.
          Files are encrypted on the server; the download decrypts them for you.
        </p>
      </div>
    </div>
  )
}
