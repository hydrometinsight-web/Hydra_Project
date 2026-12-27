// Earlier versions of a drawing. Server side only.
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

const EVERY = 10 * 60_000, KEEP_AUTO = 30, KEEP_NAMED = 20

/** Stores the saved state of a drawing. Without a label it does so only when the last copy is older than ten minutes. */
export async function keepVersion(d: { id: string; name: string; data: unknown }, label?: string) {
  if (!d.data) return null
  const last = await prisma.demoDrawingVersion.findFirst({ where: { drawingId: d.id }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } })
  if (!label && last && Date.now() - +new Date(last.createdAt) < EVERY) return null
  const v = await prisma.demoDrawingVersion.create({ data: { drawingId: d.id, name: d.name, ...(label ? { label } : {}), data: d.data as Prisma.InputJsonValue }, select: { id: true } })
  for (const [where, keep] of [[{ drawingId: d.id, label: null }, KEEP_AUTO], [{ drawingId: d.id, label: { not: null } }, KEEP_NAMED]] as const) {
    const old = await prisma.demoDrawingVersion.findMany({ where, orderBy: { createdAt: 'desc' }, skip: keep, select: { id: true } })
    if (old.length) await prisma.demoDrawingVersion.deleteMany({ where: { id: { in: old.map((x: { id: string }) => x.id) } } })
  }
  return v
}
