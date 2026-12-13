'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import SubscribersPanel, { type AdminSubscriber } from '@/components/admin/SubscribersPanel'
import SendCampaignDialog from '@/components/admin/SendCampaignDialog'
import CampaignsPanel, { type AdminCampaign } from '@/components/admin/CampaignsPanel'

type Subscriber = AdminSubscriber

type Campaign = AdminCampaign

export default function NewsletterPage() {
  const router = useRouter()
  const [subscribers, setSubscribers] = useState<Subscriber[]>([])
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'subscribers' | 'campaigns'>('subscribers')
  const [sending, setSending] = useState<Campaign | null>(null)
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    confirmed: 0,
    pending: 0,
    unsubscribed: 0,
    bySource: [] as { source: string; count: number }[],
  })

  useEffect(() => {
    const token = localStorage.getItem('adminToken')
    if (!token) {
      router.push('/admin')
      return
    }

    fetchData(token)
  }, [router])

  const fetchData = async (token: string) => {
    try {
      // Fetch subscribers
      const subscribersRes = await fetch('/api/admin/newsletter/subscribers', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (subscribersRes.ok) {
        const subscribersData = await subscribersRes.json()
        setSubscribers(subscribersData.subscribers || [])
        setStats({ total: 0, active: 0, inactive: 0, confirmed: 0, pending: 0, unsubscribed: 0, bySource: [], ...(subscribersData.stats || {}) })
      }

      // Fetch campaigns
      const campaignsRes = await fetch('/api/admin/newsletter/campaigns', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (campaignsRes.ok) {
        const campaignsData = await campaignsRes.json()
        setCampaigns(campaignsData || [])
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleTestSend = async (campaignId: string) => {
    const testEmail = prompt('Send a test copy to which email address?')
    if (!testEmail) return
    const token = localStorage.getItem('adminToken')
    if (!token) {
      router.push('/admin')
      return
    }
    try {
      const res = await fetch('/api/admin/newsletter/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ campaignId, testEmail }),
      })
      const data = await res.json()
      alert(res.ok ? data.message : data.error || 'Test send failed')
    } catch {
      alert('Test send failed')
    }
  }

  const handleSendCampaign = (campaignId: string) => {
    const c = campaigns.find((x) => x.id === campaignId)
    if (c) setSending(c)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#93D419] mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Newsletter Management</h1>
        <div className="flex gap-3">
          <Link
            href="/admin/newsletter/new"
            className="bg-[#93D419] text-gray-900 px-4 py-2 rounded-lg hover:bg-[#7fb315] transition-colors font-semibold inline-flex items-center gap-2"
          >
            <Image src="/logo1.png" alt="Logo" width={16} height={16} className="w-4 h-4 object-contain" />
            New Campaign
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-lg shadow-md p-4">
          <p className="text-sm font-medium text-gray-600">Total</p>
          <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
        </div>
        <div className="bg-white rounded-lg shadow-md p-4">
          <p className="text-sm font-medium text-gray-600">Confirmed (receive newsletters)</p>
          <p className="text-3xl font-bold text-green-600">{stats.confirmed}</p>
        </div>
        <div className="bg-white rounded-lg shadow-md p-4">
          <p className="text-sm font-medium text-gray-600">Awaiting confirmation</p>
          <p className="text-3xl font-bold text-amber-600">{stats.pending}</p>
        </div>
        <div className="bg-white rounded-lg shadow-md p-4">
          <p className="text-sm font-medium text-gray-600">Unsubscribed</p>
          <p className="text-3xl font-bold text-gray-500">{stats.unsubscribed}</p>
        </div>
      </div>

      {stats.bySource.length > 0 && (
        <div className="bg-white rounded-lg shadow-md p-4 mb-6">
          <p className="text-sm font-medium text-gray-600 mb-2">Active subscribers by signup source</p>
          <div className="flex flex-wrap gap-2">
            {stats.bySource.map((s) => (
              <span key={s.source} className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-sm">
                <span className="text-gray-700">{s.source}</span>
                <span className="font-semibold text-gray-900">{s.count}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-md">
        <div className="border-b border-gray-200">
          <nav className="flex -mb-px">
            <button
              onClick={() => setActiveTab('subscribers')}
              className={`py-4 px-6 text-sm font-medium border-b-2 ${
                activeTab === 'subscribers'
                  ? 'border-[#93D419] text-[#93D419]'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Subscribers ({stats.total})
            </button>
            <button
              onClick={() => setActiveTab('campaigns')}
              className={`py-4 px-6 text-sm font-medium border-b-2 ${
                activeTab === 'campaigns'
                  ? 'border-[#93D419] text-[#93D419]'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Campaigns ({campaigns.length})
            </button>
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'subscribers' ? (
            <SubscribersPanel
              subscribers={subscribers}
              onChanged={() => {
                const t = localStorage.getItem('adminToken')
                if (t) fetchData(t)
              }}
            />
          ) : (
            <CampaignsPanel
              campaigns={campaigns}
              onSend={(c) => setSending(c)}
              onChanged={() => {
                const t = localStorage.getItem('adminToken')
                if (t) fetchData(t)
              }}
            />
          )}
        </div>
      </div>
      {sending && (
        <SendCampaignDialog
          campaign={sending}
          confirmedSubscribers={stats.confirmed}
          onClose={() => setSending(null)}
          onSent={(m) => {
            setSending(null)
            alert(m)
            const t = localStorage.getItem('adminToken')
            if (t) fetchData(t)
          }}
        />
      )}
    </div>
  )
}

