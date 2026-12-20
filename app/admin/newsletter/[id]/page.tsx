'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import SendCampaignDialog from '@/components/admin/SendCampaignDialog'
import { exportCampaignPdf, sendTest } from '@/components/admin/campaignActions'

interface Campaign {
  id: string
  subject: string
  status: string
  recipients: number
  sentAt: string | null
  scheduledAt: string | null
  createdAt: string
}

const STATUS_CLS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700',
  scheduled: 'bg-blue-100 text-blue-800',
  sending: 'bg-amber-100 text-amber-800',
  sent: 'bg-green-100 text-green-800',
  failed: 'bg-red-100 text-red-800',
}

export default function CampaignPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [html, setHtml] = useState('')
  const [confirmed, setConfirmed] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [showSend, setShowSend] = useState(false)
  const [busy, setBusy] = useState(false)
  const [scheduling, setScheduling] = useState(false)
  const [when, setWhen] = useState('')

  const load = useCallback(async () => {
    const token = localStorage.getItem('adminToken')
    if (!token) return router.push('/admin')
    const res = await fetch(`/api/admin/newsletter/campaigns/${id}`, { headers: { Authorization: `Bearer ${token}` } })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return setError(data.error || 'Could not load campaign')
    setCampaign(data.campaign)
    setHtml(data.previewHtml)
    setConfirmed(data.confirmedSubscribers)
  }, [id, router])

  useEffect(() => {
    load()
  }, [load])

  async function test() {
    const to = prompt('Send a test copy to which email address?', 'hello@hydrometinsight.com')
    if (!to) return
    setBusy(true)
    const r = await sendTest(id, to)
    setBusy(false)
    setNotice({ ok: r.ok, text: r.message })
  }

  async function duplicate() {
    const token = localStorage.getItem('adminToken')
    setBusy(true)
    const res = await fetch(`/api/admin/newsletter/campaigns/${id}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (res.ok) router.push(`/admin/newsletter/${data.id}/edit`)
    else setNotice({ ok: false, text: data.error || 'Duplicate failed' })
  }

  async function post(body: Record<string, unknown>) {
    const token = localStorage.getItem('adminToken')
    setBusy(true)
    const res = await fetch('/api/admin/newsletter/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ campaignId: id, ...body }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    setNotice({ ok: res.ok, text: data.message || data.error || (res.ok ? 'Done' : 'Failed') })
    if (res.ok) {
      setScheduling(false)
      load()
    }
  }

  function openSchedule() {
    // Default: next Monday 08:30 local time.
    const d = new Date()
    d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7))
    d.setHours(8, 30, 0, 0)
    const pad = (n: number) => String(n).padStart(2, '0')
    setWhen(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T08:30`)
    setScheduling(true)
  }

  async function pdf() {
    setBusy(true)
    const err = await exportCampaignPdf(id)
    setBusy(false)
    if (err) setNotice({ ok: false, text: err })
  }

  async function remove() {
    if (!confirm('Delete this draft campaign? This cannot be undone.')) return
    const token = localStorage.getItem('adminToken')
    const res = await fetch(`/api/admin/newsletter/campaigns/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
    const data = await res.json().catch(() => ({}))
    if (res.ok) router.push('/admin/newsletter')
    else setNotice({ ok: false, text: data.error || 'Delete failed' })
  }

  if (error) return <div className="p-6 text-red-700">{error}</div>
  if (!campaign) return <div className="p-6 text-gray-600">Loading…</div>

  const draft = campaign.status === 'draft' || campaign.status === 'failed'
  const btn = 'px-4 py-2 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50'

  return (
    <div className="p-6">
      <Link href="/admin/newsletter" className="text-sm text-lime-700 hover:underline">← Newsletter</Link>
      <div className="flex flex-wrap items-start justify-between gap-4 mt-2 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{campaign.subject}</h1>
          <p className="text-sm text-gray-500 mt-1">
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium mr-2 ${STATUS_CLS[campaign.status] || STATUS_CLS.draft}`}>
              {campaign.status}
            </span>
            Created {new Date(campaign.createdAt).toLocaleString('en-GB')}
            {campaign.sentAt && ` · Sent ${new Date(campaign.sentAt).toLocaleString('en-GB')} to ${campaign.recipients}`}
            {campaign.status === 'scheduled' && campaign.scheduledAt && (
              <b className="text-blue-800"> · Sends automatically {new Date(campaign.scheduledAt).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} to {confirmed} subscribers</b>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {draft && (
            <Link href={`/admin/newsletter/${id}/edit`} className={`${btn} border border-gray-300 text-gray-700 hover:bg-gray-50`}>
              Edit
            </Link>
          )}
          <button onClick={duplicate} disabled={busy} className={`${btn} border border-gray-300 text-gray-700 hover:bg-gray-50`}>
            Duplicate
          </button>
          <button onClick={test} disabled={busy} className={`${btn} border border-gray-300 text-gray-700 hover:bg-gray-50`}>
            Send test
          </button>
          {draft && (
            <button onClick={() => setShowSend(true)} disabled={busy} className={`${btn} bg-[#93D419] text-gray-900 hover:bg-[#7fb315]`}>
              Send to {confirmed}
            </button>
          )}
          {draft && (
            <button onClick={openSchedule} disabled={busy} className={`${btn} border border-blue-300 text-blue-700 hover:bg-blue-50`}>
              Schedule…
            </button>
          )}
          {campaign.status === 'scheduled' && (
            <>
              <button onClick={() => post({ cancelSchedule: true })} disabled={busy} className={`${btn} border border-gray-300 text-gray-700 hover:bg-gray-50`}>
                Cancel schedule
              </button>
              <button onClick={() => setShowSend(true)} disabled={busy} className={`${btn} bg-[#93D419] text-gray-900 hover:bg-[#7fb315]`}>
                Send now
              </button>
            </>
          )}
          <button onClick={pdf} disabled={busy} className={`${btn} bg-blue-500 text-white hover:bg-blue-600`}>
            Export PDF
          </button>
          {draft && (
            <button onClick={remove} disabled={busy} className={`${btn} border border-red-300 text-red-700 hover:bg-red-50`}>
              Delete
            </button>
          )}
        </div>
      </div>

      {scheduling && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm">
          <span className="text-blue-900">Send automatically to {confirmed} confirmed subscribers at</span>
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="rounded border border-blue-300 px-2 py-1" />
          <span className="text-xs text-blue-800">(your local time; checked every 5 minutes)</span>
          <button
            onClick={() => when && post({ scheduleAt: new Date(when).toISOString() })}
            disabled={busy || !when}
            className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}
          >
            Schedule
          </button>
          <button onClick={() => setScheduling(false)} className="text-blue-800 underline">Cancel</button>
        </div>
      )}

      {notice && (
        <div className={`mb-4 px-4 py-2 rounded-md text-sm ${notice.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {notice.text}
        </div>
      )}

      <p className="text-xs text-gray-500 mb-2">Preview: exactly what subscribers receive (the unsubscribe link is personal in real emails).</p>
      <iframe title="Newsletter preview" srcDoc={html} sandbox="" className="w-full h-[75vh] border border-gray-200 rounded-lg bg-white" />

      {showSend && (
        <SendCampaignDialog
          campaign={campaign}
          confirmedSubscribers={confirmed}
          onClose={() => setShowSend(false)}
          onSent={(m) => {
            setShowSend(false)
            setNotice({ ok: true, text: m })
            load()
          }}
        />
      )}
    </div>
  )
}
