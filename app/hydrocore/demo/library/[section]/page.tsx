import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { CATALOGS } from '@/lib/hydrocore/library'
import AppShell from '../../AppShell'
import CatalogBrowser from './CatalogBrowser'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Library · HydroCore', robots: { index: false, follow: false } }

export default async function CatalogPage({ params }: { params: { section: string } }) {
  const invite = await currentDemoInvite()
  if (!invite) redirect('/hydrocore/demo')
  const cat = CATALOGS[params.section as keyof typeof CATALOGS]
  if (!cat) notFound()
  const projects = await prisma.demoProject.findMany({
    where: { inviteId: invite.id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, updatedAt: true },
  })
  return (
    <AppShell label={invite.label} projects={projects} active={cat.key}>
      <main className="mx-auto flex w-full max-w-none flex-col 2xl:px-14 gap-6 px-4 py-8 sm:px-6 lg:px-10">
        <div>
          <div className="font-mono text-xs font-semibold text-[#93D419]">{cat.eyebrow}</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{cat.title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{cat.intro}</p>
        </div>
        <CatalogBrowser items={[...cat.items]} />
      </main>
    </AppShell>
  )
}
