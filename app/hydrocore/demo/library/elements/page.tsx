import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import AppShell from '../../AppShell'
import ElementBrowser from './ElementBrowser'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Elements · HydroCore', robots: { index: false, follow: false } }

export default async function ElementsPage() {
  const invite = await currentDemoInvite()
  if (!invite) redirect('/hydrocore/demo')
  const projects = await prisma.demoProject.findMany({
    where: { inviteId: invite.id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, updatedAt: true },
  })
  return (
    <AppShell label={invite.label} projects={projects} active="library-elements">
      <main className="mx-auto flex w-full max-w-none flex-col 2xl:px-14 gap-6 px-4 py-8 sm:px-6 lg:px-10">
        <div>
          <div className="font-mono text-xs font-semibold text-[#93D419]">LIBRARY · ELEMENTS</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Element library</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">Atomic weights, common oxidation states in solution and electrowinning yield for the elements met in hydrometallurgy.</p>
        </div>
        <ElementBrowser />
      </main>
    </AppShell>
  )
}
