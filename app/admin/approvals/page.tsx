'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { APPROVAL_SYNC_SCRIPT } from '@/lib/appsScript'

type State = 'waiting' | 'draft' | 'scheduled' | 'live' | 'not-approved'
type Row = {
  code: string
  date: string | null
  title: string
  sourceUrl: string | null
  category: string | null
  importance: number | null
  approved: boolean
  sheetStatus: string | null
  note: string | null
  state: State
  siteLink: string | null
  newsId: string | null
}
type Data = { lastSync: string | null; counts: Record<string, number>; rows: Row[] }

const TABS: { key: State | 'all'; label: string }[] = [
  { key: 'waiting', label: 'Waiting' },
  { key: 'draft', label: 'Drafts' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'live', label: 'Live' },
  { key: 'not-approved', label: 'Not approved' },
  { key: 'all', label: 'All' },
]
const BADGE: Record<State, string> = {
  waiting: 'bg-amber-100 text-amber-900',
  draft: 'bg-gray-100 text-gray-800',
  scheduled: 'bg-sky-100 text-sky-900',
  live: 'bg-lime-100 text-lime-900',
  'not-approved': 'bg-white text-gray-500 ring-1 ring-gray-200',
}
const STATE_LABEL: Record<State, string> = {
  waiting: 'Waiting',
  draft: 'Draft',
  scheduled: 'Scheduled',
  live: 'Live',
  'not-approved': 'Not approved',
}
const countKey = (k: State) => (k === 'not-approved' ? 'notApproved' : k)

function ago(iso: string | null) {
  if (!iso) return 'never'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  return h < 48 ? `${h} h ago` : new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'medium' })
}

export default function ApprovalsPage() {
  const router = useRouter()
  const [data, setData] = useState<Data | null>(null)
  const [tab, setTab] = useState<State | 'all'>('waiting')
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const [tokenInfo, setTokenInfo] = useState<{ configured: boolean; createdAt: string | null } | null>(null)
  const [newToken, setNewToken] = useState('')
  const [showSetup, setShowSetup] = useState(false)
  const [copied, setCopied] = useState('')

  const load = async () => {
    const r = await fetch('/api/admin/approvals', { cache: 'no-store' })
    if (r.status === 401) return router.push('/admin')
    setData(await r.json())
    const t = await fetch('/api/admin/sync-token', { cache: 'no-store' })
    if (t.ok) setTokenInfo(await t.json())
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (tokenInfo && !tokenInfo.configured) setShowSetup(true)
  }, [tokenInfo])

  const rows = useMemo(() => (data?.rows || []).filter((r) => tab === 'all' || r.state === tab), [data, tab])

  const createDraft = async (code: string) => {
    setBusy(code)
    setErr('')
    try {
      const r = await fetch('/api/admin/approvals/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Could not create the draft')
      router.push(`/admin/haberler/${d.id}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create the draft')
      setBusy(null)
    }
  }

  const makeToken = async () => {
    if (tokenInfo?.configured && !confirm('A new token stops the old one. The sheet needs the new token. Continue?')) return
    const r = await fetch('/api/admin/sync-token', { method: 'POST' })
    const d = await r.json()
    if (r.ok) {
      setNewToken(d.token)
      setTokenInfo({ configured: true, createdAt: new Date().toISOString() })
    }
  }

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      setTimeout(() => setCopied(''), 2000)
    } catch {
      /* clipboard blocked: the text is still selectable */
    }
  }

  return (
    <div className="p-6 lg:p-8 max-w-6xl">
      <div className="flex flex-wrap items-start gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900">Approval queue</h1>
          <p className="mt-1 text-sm text-gray-600">
            Rows from the approval sheet (Haberler tab). Approved rows wait here until they have a draft on the site.
            Last sync: <span className="font-semibold text-gray-800">{ago(data?.lastSync || null)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSetup((v) => !v)}
          className="ml-auto rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
        >
          {showSetup ? 'Hide sheet setup' : 'Connect the sheet'}
        </button>
      </div>

      {showSetup && (
        <section className="mt-6 rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-700">
          <h2 className="text-base font-bold text-gray-900">Connect the approval sheet</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            <li>
              Create a sync token.{' '}
              {tokenInfo?.configured ? (
                <span className="text-gray-500">A token exists (created {ago(tokenInfo.createdAt)}).</span>
              ) : (
                <span className="text-gray-500">No token yet.</span>
              )}{' '}
              <button type="button" onClick={makeToken} className="ml-1 font-semibold text-lime-700 hover:underline">
                {tokenInfo?.configured ? 'Create a new token' : 'Create token'}
              </button>
              {newToken && (
                <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="font-semibold text-amber-900">Copy it now. It is shown only once.</p>
                  <div className="mt-2 flex items-center gap-2">
                    <code className="flex-1 select-all break-all rounded bg-white px-2 py-1 font-mono text-xs">{newToken}</code>
                    <button type="button" onClick={() => copy(newToken, 'token')} className="rounded bg-gray-900 px-3 py-1 text-xs font-semibold text-white">
                      {copied === 'token' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}
            </li>
            <li>
              In the sheet open <b>Extensions → Apps Script</b>, replace the code with the script below and save.{' '}
              <button type="button" onClick={() => copy(APPROVAL_SYNC_SCRIPT, 'script')} className="font-semibold text-lime-700 hover:underline">
                {copied === 'script' ? 'Copied' : 'Copy script'}
              </button>
            </li>
            <li>
              Run <code className="rounded bg-gray-100 px-1">setToken</code> once and paste the token.
            </li>
            <li>
              Run <code className="rounded bg-gray-100 px-1">installTrigger</code> once and allow the Google permission prompt. The sheet then syncs every 15 minutes.
            </li>
          </ol>
          <details className="mt-3">
            <summary className="cursor-pointer font-semibold text-gray-800">Show the script</summary>
            <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-gray-900 p-3 text-xs text-gray-100">{APPROVAL_SYNC_SCRIPT}</pre>
          </details>
          <p className="mt-3 text-gray-500">
            The script writes back only the Durum and link columns, and only when the site knows more. Your notes such as “Yayında (LinkedIn …)” stay as they are.
          </p>
        </section>
      )}

      <div className="mt-6 flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => {
          const n = t.key === 'all' ? data?.rows.length : data?.counts[countKey(t.key)]
          const on = tab === t.key
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.key)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${on ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50'}`}
            >
              {t.label}
              <span className={`ml-1.5 ${on ? 'text-gray-300' : 'text-gray-400'}`}>{n ?? '–'}</span>
            </button>
          )
        })}
      </div>

      {err && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</p>}

      <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200 bg-white">
        {!data ? (
          <p className="p-6 text-gray-500">Loading…</p>
        ) : data.rows.length === 0 ? (
          <p className="p-6 text-gray-500">No rows yet. Connect the sheet above; rows appear after the first sync.</p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-gray-500">Nothing here.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">ID</th>
                <th scope="col" className="px-4 py-3 font-medium">Title</th>
                <th scope="col" className="px-4 py-3 font-medium">Category</th>
                <th scope="col" className="px-4 py-3 font-medium">State</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((r) => (
                <tr key={r.code} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-500">
                    {r.code}
                    {r.importance ? <div className="mt-1 text-[11px] text-gray-400">Importance {r.importance}</div> : null}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-gray-900">{r.title}</div>
                    {r.sourceUrl && (
                      <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-0.5 block max-w-md truncate text-xs text-gray-500 hover:underline">
                        {r.sourceUrl.replace(/^https?:\/\/(www\.)?/, '')}
                      </a>
                    )}
                    {r.note && <div className="mt-1 text-xs text-gray-500">Note: {r.note}</div>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600">{r.category || '–'}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${BADGE[r.state]}`}>{STATE_LABEL[r.state]}</span>
                    {r.sheetStatus && <div className="mt-1 max-w-[180px] truncate text-[11px] text-gray-400" title={r.sheetStatus}>Sheet: {r.sheetStatus}</div>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {r.state === 'waiting' && (
                      <button
                        type="button"
                        onClick={() => createDraft(r.code)}
                        disabled={busy !== null}
                        className="rounded-lg bg-[#93D419] px-3 py-1.5 text-xs font-semibold text-gray-900 hover:bg-[#7fb315] disabled:opacity-50"
                      >
                        {busy === r.code ? 'Creating…' : 'Create draft'}
                      </button>
                    )}
                    {r.newsId && r.state !== 'live' && (
                      <Link href={`/admin/haberler/${r.newsId}`} className="text-xs font-semibold text-lime-700 hover:underline">
                        Edit
                      </Link>
                    )}
                    {r.state === 'live' && r.siteLink && (
                      <a href={r.siteLink} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-lime-700 hover:underline">
                        View
                      </a>
                    )}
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
