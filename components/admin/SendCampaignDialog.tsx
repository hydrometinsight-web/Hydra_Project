'use client'

import { useState } from 'react'
import { sendCampaign } from './campaignActions'

// In-page confirmation for sending a campaign to every confirmed subscriber.
export default function SendCampaignDialog({
  campaign,
  confirmedSubscribers,
  onClose,
  onSent,
}: {
  campaign: { id: string; subject: string }
  confirmedSubscribers: number
  onClose: () => void
  onSent: (message: string) => void
}) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function go() {
    setBusy(true)
    setError(null)
    const r = await sendCampaign(campaign.id)
    setBusy(false)
    if (r.ok) onSent(r.message)
    else setError(r.message)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" role="dialog" aria-modal="true">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Send newsletter</h2>
        <p className="text-sm text-gray-700 mb-1">
          <span className="font-medium">“{campaign.subject}”</span>
        </p>
        <p className="text-sm text-gray-700 mb-4">
          will go to <span className="font-semibold">{confirmedSubscribers} confirmed subscribers</span>. This cannot be undone.
          Use <em>Send test</em> first if you have not checked it.
        </p>
        <label className="block text-xs text-gray-600 mb-1">Type SEND to confirm</label>
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm mb-3"
          autoFocus
        />
        {error && <p className="text-sm text-red-700 mb-3">{error}</p>}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} disabled={busy} className="px-4 py-2 rounded-md text-sm border border-gray-300">
            Cancel
          </button>
          <button
            onClick={go}
            disabled={busy || typed.trim().toUpperCase() !== 'SEND' || confirmedSubscribers === 0}
            className="px-4 py-2 rounded-md text-sm font-semibold bg-[#93D419] text-gray-900 disabled:opacity-50"
          >
            {busy ? 'Sending…' : `Send to ${confirmedSubscribers}`}
          </button>
        </div>
      </div>
    </div>
  )
}
