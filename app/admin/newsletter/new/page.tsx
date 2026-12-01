'use client'

import Link from 'next/link'
import CampaignEditor from '@/components/admin/CampaignEditor'

export default function NewNewsletterPage() {
  return (
    <div className="p-6">
      <Link href="/admin/newsletter" className="text-sm text-lime-700 hover:underline">← Newsletter</Link>
      <h1 className="text-3xl font-bold text-gray-900 mt-2 mb-6">New campaign</h1>
      <CampaignEditor />
    </div>
  )
}
