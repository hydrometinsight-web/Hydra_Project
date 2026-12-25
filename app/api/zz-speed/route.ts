// Temporary, preview branch only: how long one database round trip takes from where this runs.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (process.env.VERCEL_ENV === 'production') return new NextResponse('Not Found', { status: 404 })
  const t: number[] = []
  const run = async (f: () => Promise<unknown>) => { const a = performance.now(); await f(); t.push(Math.round(performance.now() - a)) }
  for (let i = 0; i < 4; i++) await run(() => prisma.$queryRaw`SELECT 1`)
  const one = t.splice(0)
  for (let i = 0; i < 3; i++) await run(() => prisma.event.count())
  let place = 'unknown', pooled = false
  try {
    const u = new URL(process.env.DATABASE_URL || '')
    place = u.hostname.match(/(us|eu|ap|sa|ca|af|me|il)-[a-z]+-\d/)?.[0] ?? 'unknown'
    pooled = u.searchParams.get('pgbouncer') === 'true' || /pool/.test(u.hostname)
  } catch {}
  return NextResponse.json({ functionRegion: process.env.VERCEL_REGION, databaseRegion: place, pooled, select1: one, count: t })
}
