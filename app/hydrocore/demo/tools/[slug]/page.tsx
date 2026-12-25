import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { early, pageInvite, pageInviteId, shellData } from '@/lib/hydrocore/shellData'
import { TOOLS } from '@/lib/hydrocore/tools'
import AppShell from '../../AppShell'
import { ToolVersion } from '../../ui'
import CalcStart from '../../calc/CalcStart'
import { CALC_TOOLS, sanitizeCalcInfo } from '@/lib/hydrocore/calcInfo'
import { lastDetailRows, lastDetails } from '@/lib/hydrocore/lastDetails'
import { sanitizeSettings } from '@/lib/hydrocore/settings'
import Projects from '../../Projects'
import Drawings from '../../Drawings'
import HowTo from '../../help/HowTo'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Tools · HydroCore', robots: { index: false, follow: false } }

export default async function ToolPage({ params }: { params: { slug: string } }) {
  const id = pageInviteId()
  if (!id) redirect('/hydrocore/demo')
  const tool = TOOLS.find((t) => t.slug === params.slug)
  if (!tool || tool.status !== 'available') notFound()
  // All reads start together; nothing is shown until the invite itself is confirmed
  const inviteRead = pageInvite()
  const drawingsRead = early(tool.slug === 'pfd-pid'
    ? prisma.demoDrawing.findMany({ where: { inviteId: id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, kind: true, projectId: true, updatedAt: true } })
    : Promise.resolve([]))
  const calcsRead = early(CALC_TOOLS.includes(tool.slug)
    ? prisma.demoCalc.findMany({ where: { inviteId: id, tool: tool.slug }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, info: true, updatedAt: true } })
    : Promise.resolve([]))
  const lastRead = early(lastDetailRows(id))
  const invite = await inviteRead
  if (!invite) redirect('/hydrocore/demo')
  const [{ projects }, drawings, calcs, last] = await Promise.all([shellData(id), drawingsRead, calcsRead, lastRead])
  const details = lastDetails(last, invite.settings)
  return (
    <AppShell label={invite.label} projects={projects} active={tool.slug} compact>
      <main className="mx-auto flex w-full max-w-none flex-col 2xl:px-14 gap-6 px-4 py-8 sm:px-6 lg:px-10">
        <div>
          <div className="font-mono text-xs font-semibold" style={{ color: tool.color }}>{tool.short.toUpperCase()}</div>
          <div className="mt-1 flex items-center gap-3"><h1 className="text-2xl font-bold tracking-tight">{tool.title}</h1><ToolVersion slug={tool.slug} /><HowTo slug={tool.slug} /></div>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{tool.text}</p>
        </div>
        {tool.slug === 'mass-balance' ? (
          <Projects projects={projects.map((p) => ({ ...p, updatedAt: p.updatedAt.toISOString() }))} details={details} hours={sanitizeSettings(invite.settings).defaultHours} />
        ) : tool.slug === 'pfd-pid' ? (
          <Drawings projects={projects.map((p) => ({ id: p.id, name: p.name }))} drawings={drawings.map((d) => ({ ...d, updatedAt: d.updatedAt.toISOString() }))} details={details} />
        ) : (
          <CalcStart
            tool={tool.slug}
            title={tool.title}
            details={details}
            items={calcs.map((c) => {
              const i = sanitizeCalcInfo(c.info)
              return { id: c.id, name: c.name, sub: [i.project, i.site].filter(Boolean).join(' · ') || undefined, href: `/hydrocore/demo/c/${c.id}`, api: `/api/hydrocore/calcs/${c.id}`, at: c.updatedAt.toISOString() }
            })}
          />
        )}
      </main>
    </AppShell>
  )
}
