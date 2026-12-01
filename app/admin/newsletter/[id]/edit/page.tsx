'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import CampaignEditor, { type CampaignDraft } from '@/components/admin/CampaignEditor'

export default function EditCampaignPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [initial, setInitial] = useState<CampaignDraft | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const token = localStorage.getItem('adminToken')
    if (!token) return router.push('/admin')
    fetch(`/api/admin/newsletter/campaigns/${id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (r) => {
        const d = await r.json()
        if (!r.ok) throw new Error(d.error || 'Could not load campaign')
        if (d.campaign.status === 'sent' || d.campaign.status === 'sending') throw new Error('This campaign has been sent and can no longer be edited. Duplicate it to reuse the content.')
        setInitial({ subject: d.campaign.subject, content: d.campaign.content, htmlContent: d.campaign.htmlContent || '' })
      })
      .catch((e) => setError(e.message))
  }, [id, router])

  return (
    <div className="p-6">
      <Link href={`/admin/newsletter/${id}`} className="text-sm text-lime-700 hover:underline">← Campaign</Link>
      <h1 className="text-3xl font-bold text-gray-900 mt-2 mb-6">Edit campaign</h1>
      {error ? <p className="text-red-700">{error}</p> : initial ? <CampaignEditor initial={initial} campaignId={id} /> : <p className="text-gray-600">Loading…</p>}
    </div>
  )
}
