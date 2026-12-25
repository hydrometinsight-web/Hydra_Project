// Server only: details to pre-fill in a new form, so project and author are typed once.
import { prisma } from '@/lib/prisma'
import { sanitizeCalcInfo, type CalcInfo } from './calcInfo'
import { sanitizeSettings } from './settings'

/** The newest calculation and project, read from the database. */
export function lastDetailRows(inviteId: string) {
  return Promise.all([
    prisma.demoCalc.findFirst({ where: { inviteId }, orderBy: { createdAt: 'desc' }, select: { info: true, createdAt: true } }).catch(() => null),
    prisma.demoProject.findFirst({ where: { inviteId }, orderBy: { createdAt: 'desc' }, select: { data: true, createdAt: true } }).catch(() => null),
  ])
}

export function lastDetails([calc, project]: Awaited<ReturnType<typeof lastDetailRows>>, settings: unknown): CalcInfo {
  const st = sanitizeSettings(settings)
  let last = sanitizeCalcInfo(calc?.info)
  if (project && (!calc || project.createdAt > calc.createdAt)) {
    const i = ((project.data || {}) as { info?: Record<string, unknown> }).info
    if (i) last = sanitizeCalcInfo({ project: i.client, site: i.site, commodity: i.commodity, preparedBy: i.preparedBy })
  }
  // The note belongs to one calculation, so it is never carried over
  return { ...last, commodity: last.commodity || st.defaultCommodity, preparedBy: last.preparedBy || st.name, note: '' }
}
