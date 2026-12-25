import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { early, pageInviteId } from '@/lib/hydrocore/shellData'
import { currentDemoInvite } from '@/lib/demoAuth'
import { sanitizeFlowsheet } from '@/lib/hydrocore/flowsheet'
import FlowsheetEditor from './FlowsheetEditor'
import { sanitizeSettings } from '@/lib/hydrocore/settings'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Flowsheet · HydroCore', robots: { index: false, follow: false } }

export default async function ProjectPage({ params }: { params: { id: string } }) {
  const id = pageInviteId()
  if (!id) redirect('/hydrocore/demo')
  const projectRead = early(prisma.demoProject.findFirst({ where: { id: params.id, inviteId: id } }))
  const invite = await currentDemoInvite()
  if (!invite) redirect('/hydrocore/demo')
  const project = await projectRead
  if (!project) redirect('/hydrocore/demo#projects')
  return <FlowsheetEditor id={project.id} initialName={project.name} initial={sanitizeFlowsheet(project.data)} settings={sanitizeSettings(invite.settings)} />
}
