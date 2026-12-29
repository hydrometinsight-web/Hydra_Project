import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { pageInvite } from '@/lib/hydrocore/shellData'
import { sanitizeSettings } from '@/lib/hydrocore/settings'
import { TOOLS } from '@/lib/hydrocore/tools'
import GuideWindow from '../GuideWindow'
import '../../hc-light.css'

export const dynamic = 'force-dynamic'
const WITH_GUIDE = ['mass-balance', 'ree-separation', 'cementation', 'ccd', 'ph', 'neutralisation', 'precipitation', 'project-economics', 'pfd-pid']

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const t = TOOLS.find((x) => x.slug === params.slug)
  return { title: t ? `How to use ${t.title} · HydroCore` : 'HydroCore', robots: { index: false, follow: false } }
}

/** The guide on its own, for a separate window beside the tool or on a second screen. */
export default async function HelpPage({ params }: { params: { slug: string } }) {
  if (!WITH_GUIDE.includes(params.slug)) notFound()
  const invite = await pageInvite()
  if (!invite) redirect('/hydrocore/demo')
  return (
    <div data-hc-root className={`flex h-screen flex-col bg-[#111c33] text-white ${sanitizeSettings(invite.settings).theme === 'light' ? 'hc-light' : ''}`}>
      <GuideWindow slug={params.slug} />
    </div>
  )
}
