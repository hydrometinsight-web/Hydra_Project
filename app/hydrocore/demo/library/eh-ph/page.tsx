import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import AppShell from '../../AppShell'
import EhPhBrowser from './EhPhBrowser'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Eh–pH · HydroCore', robots: { index: false, follow: false } }

export default async function EhPhLibraryPage() {
  const invite = await currentDemoInvite()
  if (!invite) redirect('/hydrocore/demo')
  const projects = await prisma.demoProject.findMany({
    where: { inviteId: invite.id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, updatedAt: true },
  })
  return (
    <AppShell label={invite.label} projects={projects} active="library-ehph">
      <main className="mx-auto flex w-full max-w-none flex-col 2xl:px-14 gap-6 px-4 py-8 sm:px-6 lg:px-10">
        <div>
          <div className="font-mono text-xs font-semibold text-[#93D419]">LIBRARY · Eh–pH</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Eh–pH diagrams</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Pourbaix diagrams for metals common in hydrometallurgy. Pick a metal, then click a stability field.
          </p>
        </div>
        <EhPhBrowser />
      </main>
    </AppShell>
  )
}
