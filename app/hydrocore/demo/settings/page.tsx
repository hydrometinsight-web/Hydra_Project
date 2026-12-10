import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { sanitizeSettings } from '@/lib/hydrocore/settings'
import AppShell from '../AppShell'
import SettingsForm from './SettingsForm'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Settings · HydroCore', robots: { index: false, follow: false } }

export default async function SettingsPage() {
  const invite = await currentDemoInvite()
  if (!invite) redirect('/hydrocore/demo')
  const projects = await prisma.demoProject.findMany({
    where: { inviteId: invite.id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, updatedAt: true },
  })
  return (
    <AppShell label={invite.label} projects={projects} active="settings">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-10">
        <div>
          <div className="font-mono text-xs font-semibold text-[#93D419]">HYDROCORE · SETTINGS</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-slate-400">Your profile, units and defaults. They apply to every project under this invite.</p>
        </div>
        <SettingsForm initial={sanitizeSettings(invite.settings)} label={invite.label} projectCount={projects.length} />
      </main>
    </AppShell>
  )
}
