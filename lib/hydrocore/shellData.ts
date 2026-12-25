// Server only: what every signed-in HydroCore page needs, read once per request.
// The database is far from the server, so queries must run side by side, not one after another.
import { cache } from 'react'
import { cookies } from 'next/headers'
import { prisma } from '@/lib/prisma'
import { DEMO_COOKIE, demoInviteFromToken, inviteIdFromToken } from '@/lib/demoAuth'

type Row = { id: string; name: string; updatedAt: Date }

/** Projects, latest drawings and calculations of one invite, for the sidebar and the pages. */
export const shellData = cache(async (inviteId: string) => {
  const where = { inviteId }, orderBy = { updatedAt: 'desc' as const }
  const [projects, drawings, drawingCount, calcs, calcCount] = await Promise.all([
    prisma.demoProject.findMany({ where, orderBy, select: { id: true, name: true, updatedAt: true } }),
    prisma.demoDrawing.findMany({ where, orderBy, take: 5, select: { id: true, name: true, kind: true, updatedAt: true } }).catch(() => []),
    prisma.demoDrawing.count({ where }).catch(() => 0),
    prisma.demoCalc.findMany({ where, orderBy, take: 5, select: { id: true, name: true, tool: true, updatedAt: true } }).catch(() => []),
    prisma.demoCalc.count({ where }).catch(() => 0),
  ])
  return { projects: projects as Row[], drawings: drawings as (Row & { kind: string })[], drawingCount: drawingCount as number, calcs: calcs as (Row & { tool: string })[], calcCount: calcCount as number }
})

const readInvite = cache(() => demoInviteFromToken(cookies().get(DEMO_COOKIE)?.value))

/** Invite id from the cookie, to start queries early. Always await pageInvite() before showing their results. */
export const pageInviteId = () => inviteIdFromToken(cookies().get(DEMO_COOKIE)?.value)

/** The signed-in invite, or null. Starts the sidebar queries at the same time. */
export function pageInvite() {
  const id = pageInviteId()
  if (id) shellData(id).catch(() => {}) // reported where it is awaited
  return readInvite()
}

/** Starts a query now and leaves any error for the place that awaits it. */
export function early<T>(p: Promise<T>): Promise<T> {
  p.catch(() => {})
  return p
}
