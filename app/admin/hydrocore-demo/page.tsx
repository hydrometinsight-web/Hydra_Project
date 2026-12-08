'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

type Invite = {
  id: string
  codeHint: string
  label: string
  email: string | null
  uses: number
  lastUsedAt: string | null
  revokedAt: string | null
  createdAt: string
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '–')

export default function HydroCoreDemoAdminPage() {
  const router = useRouter()
  const [invites, setInvites] = useState<Invite[] | null>(null)
  const [label, setLabel] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [created, setCreated] = useState<{ code: string; label: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const load = async () => {
    const r = await fetch('/api/admin/demo-invites', { cache: 'no-store' })
    if (r.status === 401) return router.push('/admin')
    setInvites((await r.json()).invites || [])
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    setCreated(null)
    try {
      const r = await fetch('/api/admin/demo-invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label, email }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Could not create the invite')
      setCreated({ code: d.code, label })
      setLabel('')
      setEmail('')
      load()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create the invite')
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (inv: Invite) => {
    if (!inv.revokedAt && !confirm(`Revoke the invite for ${inv.label}? Their demo session stops working immediately.`)) return
    await fetch('/api/admin/demo-invites', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: inv.id, revoked: !inv.revokedAt }),
    })
    load()
  }

  const inviteText = created
    ? `Your HydroCore early-demo access\n\nOpen https://www.hydrometinsight.com/hydrocore/demo and enter this code:\n\n${created.code}\n\nThe code is for you only. Reply to this email with any feedback.`
    : ''

  return (
    <div className="p-6 lg:p-8 max-w-5xl">
      <h1 className="text-3xl font-extrabold text-gray-900">HydroCore demo access</h1>
      <p className="mt-1 text-sm text-gray-600">
        The demo at <a href="/hydrocore/demo" target="_blank" className="font-semibold text-lime-700 hover:underline">/hydrocore/demo</a> opens
        only with an invite code. It is hidden from search engines and not linked anywhere on the site.
      </p>

      <form onSubmit={create} className="mt-6 grid gap-3 rounded-xl border border-gray-200 bg-white p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-sm">
          <span className="font-medium text-gray-700">Who is it for</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Name or company" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="font-medium text-gray-700">Email (optional)</span>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2" />
        </label>
        <button type="submit" disabled={busy || !label.trim()} className="rounded-lg bg-[#93D419] px-4 py-2 font-semibold text-gray-900 hover:bg-[#7fb315] disabled:opacity-50">
          {busy ? 'Creating…' : 'Create invite'}
        </button>
      </form>
      {err && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</p>}

      {created && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm">
          <p className="font-semibold text-amber-900">Invite for {created.label}. Copy it now: the code is shown only once.</p>
          <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-white p-3 font-mono text-xs text-gray-800">{inviteText}</pre>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(inviteText)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              } catch {
                /* clipboard blocked: the text can still be selected */
              }
            }}
            className="mt-3 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white"
          >
            {copied ? 'Copied' : 'Copy invite text'}
          </button>
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-xl border border-gray-200 bg-white">
        {!invites ? (
          <p className="p-6 text-gray-500">Loading…</p>
        ) : invites.length === 0 ? (
          <p className="p-6 text-gray-500">No invites yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">For</th>
                <th scope="col" className="px-4 py-3 font-medium">Code</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Sign-ins</th>
                <th scope="col" className="px-4 py-3 font-medium">Last used</th>
                <th scope="col" className="px-4 py-3 font-medium">Created</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {invites.map((inv) => (
                <tr key={inv.id} className={inv.revokedAt ? 'text-gray-400' : ''}>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{inv.label}</div>
                    {inv.email && <div className="text-xs text-gray-500">{inv.email}</div>}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">…{inv.codeHint}</td>
                  <td className="px-4 py-3 text-right">{inv.uses}</td>
                  <td className="px-4 py-3">{fmt(inv.lastUsedAt)}</td>
                  <td className="px-4 py-3">{fmt(inv.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => toggle(inv)} className={`text-xs font-semibold hover:underline ${inv.revokedAt ? 'text-lime-700' : 'text-red-700'}`}>
                      {inv.revokedAt ? 'Restore' : 'Revoke'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
