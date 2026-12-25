import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { early, pageInvite, pageInviteId, shellData } from '@/lib/hydrocore/shellData'
import AppShell from '../AppShell'
import WorkList from './WorkList'
import { TOOLS } from '@/lib/hydrocore/tools'
import NewProjectButton from '../NewProjectModal'
import ExampleButton from '../ExampleButton'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'My work · HydroCore', robots: { index: false, follow: false } }

type Row = { id: string; name: string; updatedAt: Date }

// Every flowsheet, drawing and calculation of this invite in one list, newest first
export default async function WorkPage() {
  const id = pageInviteId()
  if (!id) redirect('/hydrocore/demo')
  const inviteRead = pageInvite()
  const rowsRead = early(Promise.all([
    shellData(id).then((d) => d.projects),
    prisma.demoDrawing.findMany({ where: { inviteId: id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, kind: true, updatedAt: true } }),
    prisma.demoCalc.findMany({ where: { inviteId: id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, tool: true, updatedAt: true } }),
  ]))
  const invite = await inviteRead
  if (!invite) redirect('/hydrocore/demo')
  const [projects, drawings, calcs] = (await rowsRead) as unknown as [Row[], (Row & { kind: string })[], (Row & { tool: string })[]]
  const items = [
    ...projects.map((p) => ({ id: p.id, name: p.name, type: 'Flowsheet', href: `/hydrocore/demo/p/${p.id}`, api: `/api/hydrocore/projects/${p.id}`, at: p.updatedAt.toISOString() })),
    ...drawings.map((d) => ({ id: d.id, name: d.name, type: d.kind === 'pid' ? 'P&ID' : 'PFD', href: `/hydrocore/demo/d/${d.id}`, api: `/api/hydrocore/drawings/${d.id}`, at: d.updatedAt.toISOString() })),
    ...calcs.map((c) => ({ id: c.id, name: c.name, type: TOOLS.find((t) => t.slug === c.tool)?.title ?? 'Calculation', href: `/hydrocore/demo/c/${c.id}`, api: `/api/hydrocore/calcs/${c.id}`, at: c.updatedAt.toISOString() })),
  ].sort((a, b) => b.at.localeCompare(a.at))
  return (
    <AppShell label={invite.label} projects={projects} active="work">
      <main className="flex w-full flex-col gap-6 px-4 py-10 sm:px-6 lg:px-10 2xl:px-14">
        <div className="flex flex-wrap items-end gap-4">
          <div className="mr-auto">
            <h1 className="text-3xl font-bold tracking-tight">My work</h1>
            <p className="mt-2 text-[15px] text-slate-300">Your flowsheets, drawings and calculations, private to your invite.</p>
          </div>
          <Link href="/hydrocore/demo/tools/pfd-pid" className="inline-flex h-11 items-center rounded-lg border border-[#2c4a1c] px-5 text-sm font-semibold text-white hover:border-[#93D419]">+ New drawing</Link>
          <NewProjectButton className="h-11 rounded-lg bg-[#93D419] px-5 text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c]" />
        </div>
        {items.length ? (
          <WorkList items={items} />
        ) : (
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-[#2a3a5c] bg-[#111c33]/60 p-6">
            <p className="min-w-0 flex-1 text-sm text-slate-300">Nothing here yet. Open the worked copper example to see a closed balance, or start your own.</p>
            <ExampleButton className="h-10 rounded-lg border border-[#2c4a1c] px-4 text-sm font-semibold text-white hover:border-[#93D419] disabled:opacity-60" />
          </div>
        )}
      </main>
    </AppShell>
  )
}
