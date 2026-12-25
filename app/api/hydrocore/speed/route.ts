import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'

export const dynamic = 'force-dynamic'

/** How far the server is from its database, for signed-in HydroCore users. Pages are quick only when both run in the same region. */
export async function GET() {
  const invite = await currentDemoInvite()
  if (!invite) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })
  const ms: number[] = []
  for (let i = 0; i < 4; i++) {
    const start = performance.now()
    await prisma.$queryRaw`SELECT 1`
    ms.push(Math.round(performance.now() - start))
  }
  // Only the region name is read from the address, nothing else
  const host = (process.env.DATABASE_URL || '').split('@').pop() || ''
  return NextResponse.json({ server: process.env.VERCEL_REGION ?? 'local', database: host.match(/(us|eu|ap|sa|ca|af|me|il)-[a-z]+-\d/)?.[0] ?? 'unknown', queryMs: ms }, { headers: { 'Cache-Control': 'no-store' } })
}
