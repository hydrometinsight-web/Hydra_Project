import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { TOOLS } from '@/lib/hydrocore/tools'
import { calcData, sanitizeCalcInfo } from '@/lib/hydrocore/calcInfo'
import AppShell from '../../AppShell'
import { CalcStore } from '../../calc/store'
import CalcHeader from './CalcHeader'
import { EwTool, NeutTool, SlurryTool } from '../../tools/[slug]/Tools'
import SxTool from '../../tools/[slug]/SxTool'
import AcidTool from '../../tools/[slug]/AcidTool'
import CcdTool from '../../tools/[slug]/CcdTool'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Calculation · HydroCore', robots: { index: false, follow: false } }

const VIEWS: Record<string, () => JSX.Element> = {
  slurry: SlurryTool, acid: AcidTool, ccd: CcdTool, neutralisation: NeutTool, 'sx-staging': SxTool, electrowinning: EwTool,
}

export default async function CalcPage({ params }: { params: { id: string } }) {
  const invite = await currentDemoInvite()
  if (!invite) redirect('/hydrocore/demo')
  const calc = await prisma.demoCalc.findFirst({ where: { id: params.id, inviteId: invite.id } })
  const tool = calc && TOOLS.find((t) => t.slug === calc.tool)
  const View = calc && VIEWS[calc.tool]
  if (!calc || !tool || !View) redirect('/hydrocore/demo/work')
  const projects = await prisma.demoProject.findMany({ where: { inviteId: invite.id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, updatedAt: true } })
  return (
    <AppShell label={invite.label} projects={projects} active={tool.slug} compact>
      <main className="mx-auto flex w-full max-w-none flex-col 2xl:px-14 gap-6 px-4 py-8 sm:px-6 lg:px-10">
        <CalcStore key={calc.id} id={calc.id} name={calc.name} info={sanitizeCalcInfo(calc.info)} data={calcData(calc.data)} updatedAt={calc.updatedAt.toISOString()}>
          <CalcHeader tool={{ slug: tool.slug, title: tool.title, color: tool.color }} />
          <View />
        </CalcStore>
      </main>
    </AppShell>
  )
}
