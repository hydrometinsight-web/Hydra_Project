// Server only: details to pre-fill in a new form, so project and author are typed once.
import { prisma } from '@/lib/prisma'
import { sanitizeCalcInfo, type CalcInfo } from './calcInfo'
import { sanitizeSettings } from './settings'

export async function lastDetails(inviteId: string, settings: unknown): Promise<CalcInfo> {
  const st = sanitizeSettings(settings)
  const [calc, project] = await Promise.all([
    prisma.demoCalc.findFirst({ where: { inviteId }, orderBy: { createdAt: 'desc' }, select: { info: true, createdAt: true } }).catch(() => null),
    prisma.demoProject.findFirst({ where: { inviteId }, orderBy: { createdAt: 'desc' }, select: { data: true, createdAt: true } }).catch(() => null),
  ])
  let last = sanitizeCalcInfo(calc?.info)
  if (project && (!calc || project.createdAt > calc.createdAt)) {
    const i = ((project.data || {}) as { info?: Record<string, unknown> }).info
    if (i) last = sanitizeCalcInfo({ project: i.client, site: i.site, commodity: i.commodity, preparedBy: i.preparedBy })
  }
  // The note belongs to one calculation, so it is never carried over
  return { ...last, commodity: last.commodity || st.defaultCommodity, preparedBy: last.preparedBy || st.name, note: '' }
}
