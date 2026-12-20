'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { exportCampaignPdf, sendTest } from './campaignActions'

export interface AdminCampaign {
  id: string
  subject: string
  content: string
  status: string
  recipients: number
  sentAt: string | null
  createdAt: string
  updatedAt?: string
}

type Filter = 'all' | 'draft' | 'sent' | 'failed'

const STATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: 'Draft', cls: 'bg-gray-100 text-gray-700' },
  scheduled: { label: 'Scheduled', cls: 'bg-blue-100 text-blue-800' },
  sending: { label: 'Sending', cls: 'bg-amber-100 text-amber-800' },
  sent: { label: 'Sent', cls: 'bg-green-100 text-green-800' },
  failed: { label: 'Failed', cls: 'bg-red-100 text-red-800' },
}

const fmt = (d?: string | null) =>
  d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

export default function CampaignsPanel({
  campaigns,
  onSend,
  onChanged,
}: {
  campaigns: AdminCampaign[]
  onSend: (c: AdminCampaign) => void
  onChanged: () => void
}) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: campaigns.length, draft: 0, sent: 0, failed: 0 }
    campaigns.forEach((x) => {
      if (x.status in c) c[x.status as Filter]++
    })
    return c
  }, [campaigns])

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase()
    return campaigns.filter(
      (c) => (filter === 'all' || c.status === filter) && (!n || c.subject.toLowerCase().includes(n) || c.content.toLowerCase().includes(n))
    )
  }, [campaigns, q, filter])

  const auth = () => ({ Authorization: `Bearer ${localStorage.getItem('adminToken') || ''}` })

  async function duplicate(c: AdminCampaign) {
    setBusy(c.id)
    const res = await fetch(`/api/admin/newsletter/campaigns/${c.id}`, { method: 'POST', headers: auth() })
    const d = await res.json().catch(() => ({}))
    setBusy(null)
    if (res.ok) router.push(`/admin/newsletter/${d.id}/edit`)
    else setNotice({ ok: false, text: d.error || 'Duplicate failed' })
  }

  async function remove(c: AdminCampaign) {
    if (!confirm(`Delete the draft "${c.subject}"? This cannot be undone.`)) return
    setBusy(c.id)
    const res = await fetch(`/api/admin/newsletter/campaigns/${c.id}`, { method: 'DELETE', headers: auth() })
    const d = await res.json().catch(() => ({}))
    setBusy(null)
    setNotice({ ok: res.ok, text: d.message || d.error || '' })
    if (res.ok) onChanged()
  }

  async function test(c: AdminCampaign) {
    const to = prompt('Send a test copy to which email address?', 'hello@hydrometinsight.com')
    if (!to) return
    setBusy(c.id)
    const r = await sendTest(c.id, to)
    setBusy(null)
    setNotice({ ok: r.ok, text: r.message })
  }

  async function pdf(c: AdminCampaign) {
    setBusy(c.id)
    const err = await exportCampaignPdf(c.id)
    setBusy(null)
    if (err) setNotice({ ok: false, text: err })
  }

  const btn = 'px-3 py-1.5 rounded-md text-sm font-medium transition-colors disabled:opacity-50'

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search campaigns…"
          className="flex-1 min-w-[200px] border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#93D419]"
        />
        <div className="flex rounded-md border border-gray-300 overflow-hidden text-sm">
          {(['all', 'draft', 'sent', 'failed'] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-2 ${filter === f ? 'bg-[#93D419] text-gray-900 font-semibold' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
            >
              {f[0].toUpperCase() + f.slice(1)} ({counts[f]})
            </button>
          ))}
        </div>
        <Link href="/admin/newsletter/new" className={`${btn} bg-[#93D419] text-gray-900 hover:bg-[#7fb315]`}>
          + New campaign
        </Link>
      </div>

      {notice && (
        <div className={`mb-4 px-4 py-2 rounded-md text-sm ${notice.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>{notice.text}</div>
      )}

      {rows.length === 0 ? (
        <div className="text-center py-10 text-gray-600">
          {campaigns.length === 0 ? 'No campaigns yet. Create your first newsletter!' : 'No campaigns match.'}
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((c) => {
            const st = STATUS[c.status] || STATUS.draft
            const editable = c.status === 'draft' || c.status === 'failed'
            const b = busy === c.id
            return (
              <div key={c.id} className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <Link href={`/admin/newsletter/${c.id}`} className="min-w-0 flex-1 group">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${st.cls}`}>{st.label}</span>
                      <h3 className="text-base font-semibold text-gray-900 truncate group-hover:text-lime-700">{c.subject}</h3>
                    </div>
                    <p className="text-sm text-gray-600 line-clamp-2">{c.content}</p>
                    <p className="text-xs text-gray-500 mt-2">
                      {c.status === 'sent'
                        ? `Sent ${fmt(c.sentAt)} to ${c.recipients} subscribers`
                        : c.status === 'scheduled' && (c as { scheduledAt?: string | null }).scheduledAt
                        ? `Sends automatically ${fmt((c as { scheduledAt?: string | null }).scheduledAt)}`
                        : `Created ${fmt(c.createdAt)}${c.updatedAt && c.updatedAt !== c.createdAt ? ` · edited ${fmt(c.updatedAt)}` : ''}`}
                    </p>
                  </Link>
                  <div className="flex flex-wrap gap-2">
                    {editable && (
                      <Link href={`/admin/newsletter/${c.id}/edit`} className={`${btn} border border-gray-300 text-gray-700 hover:bg-gray-50`}>
                        Edit
                      </Link>
                    )}
                    <button disabled={b} onClick={() => test(c)} className={`${btn} border border-gray-300 text-gray-700 hover:bg-gray-50`}>
                      Send test
                    </button>
                    {editable && (
                      <button disabled={b} onClick={() => onSend(c)} className={`${btn} bg-[#93D419] text-gray-900 hover:bg-[#7fb315]`}>
                        Send
                      </button>
                    )}
                    <button disabled={b} onClick={() => duplicate(c)} className={`${btn} border border-gray-300 text-gray-700 hover:bg-gray-50`}>
                      Duplicate
                    </button>
                    <button disabled={b} onClick={() => pdf(c)} className={`${btn} bg-blue-500 text-white hover:bg-blue-600`}>
                      PDF
                    </button>
                    {editable && (
                      <button disabled={b} onClick={() => remove(c)} className={`${btn} border border-red-300 text-red-700 hover:bg-red-50`}>
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
