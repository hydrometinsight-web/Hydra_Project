import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { TOOLS } from '@/lib/hydrocore/tools'
import AppShell from '../../AppShell'
import { EwTool, NeutTool, SlurryTool } from './Tools'
import SxTool from './SxTool'
import AcidTool from './AcidTool'
import CcdTool from './CcdTool'
import Projects from '../../Projects'
import Drawings from '../../Drawings'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Tools · HydroCore', robots: { index: false, follow: false } }

type ViewProps = { projects: { id: string; name: string; updatedAt: string }[]; drawings: { id: string; name: string; kind: string; projectId: string | null; updatedAt: string }[] }
const VIEWS: Record<string, (p: ViewProps) => JSX.Element> = {
  'mass-balance': ({ projects }) => <Projects projects={projects} />,
  'sx-staging': () => <SxTool />,
  electrowinning: () => <EwTool />,
  neutralisation: () => <NeutTool />,
  slurry: () => <SlurryTool />,
  acid: () => <AcidTool />,
  ccd: () => <CcdTool />,
  'pfd-pid': ({ projects, drawings }) => <Drawings projects={projects} drawings={drawings} />,
}

export default async function ToolPage({ params }: { params: { slug: string } }) {
  const invite = await currentDemoInvite()
  if (!invite) redirect('/hydrocore/demo')
  const tool = TOOLS.find((t) => t.slug === params.slug)
  const View = VIEWS[params.slug]
  if (!tool || !View) notFound()
  const projects = await prisma.demoProject.findMany({
    where: { inviteId: invite.id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, updatedAt: true },
  })
  const drawings = params.slug === 'pfd-pid'
    ? await prisma.demoDrawing.findMany({ where: { inviteId: invite.id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, kind: true, projectId: true, updatedAt: true } })
    : []
  return (
    <AppShell label={invite.label} projects={projects} active={tool.slug} compact>
      <main className="mx-auto flex w-full max-w-none flex-col 2xl:px-14 gap-6 px-4 py-8 sm:px-6 lg:px-10">
        <div>
          <div className="font-mono text-xs font-semibold" style={{ color: tool.color }}>{tool.short.toUpperCase()}</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{tool.title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{tool.text}</p>
        </div>
        <View projects={projects.map((p) => ({ ...p, updatedAt: p.updatedAt.toISOString() }))} drawings={drawings.map((d) => ({ ...d, updatedAt: d.updatedAt.toISOString() }))} />
      </main>
    </AppShell>
  )
}
