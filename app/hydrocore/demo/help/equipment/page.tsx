import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { pageInvite } from '@/lib/hydrocore/shellData'
import { sanitizeSettings } from '@/lib/hydrocore/settings'
import EquipmentTab from '../EquipmentTab'
import '../../hc-light.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Equipment guide · HydroCore', robots: { index: false, follow: false } }

/** The equipment guide in its own tab, beside the flowsheet that opened it. */
export default async function EquipmentHelpPage({ searchParams }: { searchParams: { e?: string | string[] } }) {
  const invite = await pageInvite()
  if (!invite) redirect('/hydrocore/demo')
  return (
    <div data-hc-root className={`flex h-screen flex-col bg-[#0f1a2e] text-white ${sanitizeSettings(invite.settings).theme === 'light' ? 'hc-light' : ''}`}>
      <EquipmentTab start={typeof searchParams.e === 'string' ? searchParams.e : ''} />
    </div>
  )
}
