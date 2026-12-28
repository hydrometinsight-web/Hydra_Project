import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { TOOLS } from '@/lib/hydrocore/tools'
import { CALC_TOOLS, MAX_CALCS, MAX_CALC_BYTES, calcData, calcName, sanitizeCalcInfo } from '@/lib/hydrocore/calcInfo'

export const dynamic = 'force-dynamic'

/** Saved calculations of the given tools, newest first, to take a result over into another tool. */
export async function GET(req: NextRequest) {
  const invite = await currentDemoInvite()
  if (!invite) return NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 })
  const tools = (req.nextUrl.searchParams.get('tools') ?? '').split(',').filter((t) => CALC_TOOLS.includes(t))
  if (!tools.length) return NextResponse.json({ calcs: [] })
  const calcs = await prisma.demoCalc.findMany({ where: { inviteId: invite.id, tool: { in: tools } }, orderBy: { updatedAt: 'desc' }, take: 50, select: { id: true, tool: true, name: true, data: true } })
  return NextResponse.json({ calcs })
}

// body: { tool, name, info, data? }
export async function POST(req: NextRequest) {
  const invite = await currentDemoInvite()
  if (!invite) return NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 })
  const raw = await req.text()
  if (raw.length > MAX_CALC_BYTES) return NextResponse.json({ error: 'This calculation is too large to save.' }, { status: 413 })
  let body: Record<string, unknown> = {}
  try { body = calcData(JSON.parse(raw)) } catch { return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 }) }
  const tool = CALC_TOOLS.find((t) => t === body.tool)
  if (!tool) return NextResponse.json({ error: 'Unknown tool.' }, { status: 400 })
  const count = await prisma.demoCalc.count({ where: { inviteId: invite.id } })
  if (count >= MAX_CALCS) return NextResponse.json({ error: `You can keep up to ${MAX_CALCS} calculations in the preview. Delete one to add another.` }, { status: 400 })
  const calc = await prisma.demoCalc.create({
    data: {
      inviteId: invite.id,
      tool,
      name: calcName(body.name) || TOOLS.find((t) => t.slug === tool)!.title,
      info: sanitizeCalcInfo(body.info) as unknown as Prisma.InputJsonValue,
      data: calcData(body.data) as Prisma.InputJsonValue,
    },
    select: { id: true },
  })
  return NextResponse.json({ id: calc.id }, { status: 201 })
}
