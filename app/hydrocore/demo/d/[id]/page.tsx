import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { early, pageInviteId } from '@/lib/hydrocore/shellData'
import { currentDemoInvite } from '@/lib/demoAuth'
import { sanitizeFlowsheet } from '@/lib/hydrocore/flowsheet'
import { sanitizeSettings } from '@/lib/hydrocore/settings'
import { emptyDoc, sanitizeDoc, sanitizeLibrary, type DrawingKind } from '@/lib/hydrocore/drawingModel'
import DrawingLoader from './DrawingLoader'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'PFD & P&ID · HydroCore', robots: { index: false, follow: false } }

export default async function DrawingPage({ params }: { params: { id: string } }) {
  const id = pageInviteId()
  if (!id) redirect('/hydrocore/demo')
  const drawingRead = early(prisma.demoDrawing.findFirst({ where: { id: params.id, inviteId: id } }))
  const invite = await currentDemoInvite()
  if (!invite) redirect('/hydrocore/demo')
  const dr = await drawingRead
  if (!dr) redirect('/hydrocore/demo/tools/pfd-pid')
  const kind: DrawingKind = dr.kind === 'pid' ? 'pid' : 'pfd'
  const [projects, pfds, linked, lib, others] = await Promise.all([
    prisma.demoProject.findMany({ where: { inviteId: invite.id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true } }),
    prisma.demoDrawing.findMany({ where: { inviteId: invite.id, kind: 'pfd', NOT: { id: dr.id } }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true } }),
    dr.projectId ? prisma.demoProject.findFirst({ where: { id: dr.projectId, inviteId: invite.id } }) : Promise.resolve(null),
    prisma.demoLibrary.findUnique({ where: { inviteId: invite.id } }),
    prisma.demoDrawing.findMany({ where: { inviteId: invite.id, kind: kind === 'pid' ? 'pfd' : 'pid' }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true } }),
  ])
  return (
    <DrawingLoader
      id={dr.id}
      kind={kind}
      initialName={dr.name}
      initial={sanitizeDoc(dr.data, kind) ?? emptyDoc(kind)}
      projectId={linked ? linked.id : null}
      linkedFlowsheet={linked ? sanitizeFlowsheet(linked.data) : null}
      projects={projects}
      pfds={pfds}
      others={others}
      library={sanitizeLibrary(lib?.data)}
      settings={sanitizeSettings(invite.settings)}
      savedOn={new Date(dr.updatedAt).toISOString()}
    />
  )
}
