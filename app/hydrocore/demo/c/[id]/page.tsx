import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { early, pageInvite, pageInviteId } from '@/lib/hydrocore/shellData'
import { TOOLS } from '@/lib/hydrocore/tools'
import { calcData, sanitizeCalcInfo } from '@/lib/hydrocore/calcInfo'
import { sanitizeSettings } from '@/lib/hydrocore/settings'
import { CalcStore } from '../../calc/store'
import CalcHeader, { CalcLine } from './CalcHeader'
import NeutTool from '../../tools/[slug]/NeutTool'
import EconTool from '../../tools/[slug]/EconTool'
import PhTool from '../../tools/[slug]/PhTool'
import PrecipTool from '../../tools/[slug]/PrecipTool'
import { EwTool, SlurryTool } from '../../tools/[slug]/Tools'
import SxTool from '../../tools/[slug]/SxTool'
import AcidTool from '../../tools/[slug]/AcidTool'
import CementationTool from '../../tools/[slug]/CementationTool'
import CcdTool from '../../tools/[slug]/CcdTool'
import ReeTool from '../../tools/[slug]/ReeTool'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Calculation · HydroCore', robots: { index: false, follow: false } }

const VIEWS: Record<string, () => JSX.Element> = {
  slurry: SlurryTool, acid: AcidTool, ccd: CcdTool, ph: PhTool, neutralisation: NeutTool, precipitation: PrecipTool, cementation: CementationTool, 'sx-staging': SxTool, 'ree-separation': ReeTool, electrowinning: EwTool, 'project-economics': EconTool,
}

export default async function CalcPage({ params }: { params: { id: string } }) {
  const id = pageInviteId()
  if (!id) redirect('/hydrocore/demo')
  const inviteRead = pageInvite()
  const calcRead = early(prisma.demoCalc.findFirst({ where: { id: params.id, inviteId: id } }))
  const invite = await inviteRead
  if (!invite) redirect('/hydrocore/demo')
  const calc = await calcRead
  const tool = calc && TOOLS.find((t) => t.slug === calc.tool)
  const View = calc && VIEWS[calc.tool]
  if (!calc || !tool || !View) redirect('/hydrocore/demo/work')
  return (
    <div data-hc-root className={`flex h-screen flex-col bg-[#0b1220] text-white ${sanitizeSettings(invite.settings).theme === 'light' ? 'hc-light' : ''}`}>
      <CalcStore key={calc.id} id={calc.id} tool={tool.slug} name={calc.name} info={sanitizeCalcInfo(calc.info)} data={calcData(calc.data)}>
        <CalcHeader tool={{ slug: tool.slug, title: tool.title }} />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="flex flex-col gap-5 px-4 py-5 sm:px-6 2xl:px-10"><CalcLine title={tool.title} color={tool.color} /><View /></div>
        </main>
      </CalcStore>
    </div>
  )
}
