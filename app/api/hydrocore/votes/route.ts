import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { TOOLS } from '@/lib/hydrocore/tools'

export const dynamic = 'force-dynamic'

const PLANNED = new Set(TOOLS.filter((t) => t.status === 'planned').map((t) => t.slug))

// Vote for a planned HydroCore tool (one per invite and tool)
export async function POST(req: NextRequest) {
  const invite = await currentDemoInvite()
  if (!invite) return NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const slug = typeof body.slug === 'string' ? body.slug : ''
  if (!PLANNED.has(slug)) return NextResponse.json({ error: 'Unknown tool.' }, { status: 400 })
  if (body.on) {
    await prisma.demoToolVote.upsert({
      where: { inviteId_slug: { inviteId: invite.id, slug } },
      create: { inviteId: invite.id, slug },
      update: {},
    })
  } else {
    await prisma.demoToolVote.deleteMany({ where: { inviteId: invite.id, slug } })
  }
  const [count, mine] = await Promise.all([
    prisma.demoToolVote.count({ where: { slug } }),
    prisma.demoToolVote.count({ where: { slug, inviteId: invite.id } }),
  ])
  return NextResponse.json({ slug, count, voted: mine > 0 })
}
