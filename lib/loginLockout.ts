// Persistent login lockout, shared by every server instance (the in-memory limiter is per instance).
import { prisma } from '@/lib/prisma'

const WINDOW_MS = 15 * 60 * 1000
const LOCK_MS = 15 * 60 * 1000
const LIMITS = { email: 5, ip: 20 } as const

type Kind = keyof typeof LIMITS

export async function lockedFor(keys: { kind: Kind; value: string }[]): Promise<number> {
  const rows = await prisma.loginAttempt.findMany({ where: { key: { in: keys.map((k) => `${k.kind}:${k.value}`) } } })
  const now = Date.now()
  const until = Math.max(0, ...rows.map((r: { lockedUntil: Date | null }) => (r.lockedUntil ? r.lockedUntil.getTime() : 0)))
  return until > now ? Math.ceil((until - now) / 1000) : 0
}

export async function recordFailure(keys: { kind: Kind; value: string }[]) {
  const now = new Date()
  for (const { kind, value } of keys) {
    const key = `${kind}:${value}`
    const row = await prisma.loginAttempt.findUnique({ where: { key } })
    const fresh = !row || now.getTime() - row.firstAt.getTime() > WINDOW_MS
    const count = fresh ? 1 : row!.count + 1
    const lockedUntil = count >= LIMITS[kind] ? new Date(now.getTime() + LOCK_MS) : fresh ? null : row!.lockedUntil
    await prisma.loginAttempt.upsert({
      where: { key },
      create: { key, count, firstAt: now, lockedUntil },
      update: { count, firstAt: fresh ? now : row!.firstAt, lockedUntil },
    })
  }
}

export async function clearFailures(keys: { kind: Kind; value: string }[]) {
  await prisma.loginAttempt.deleteMany({ where: { key: { in: keys.map((k) => `${k.kind}:${k.value}`) } } })
}
