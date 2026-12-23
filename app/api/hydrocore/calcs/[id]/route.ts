import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { MAX_CALC_BYTES, calcData, calcName, sanitizeCalcInfo } from '@/lib/hydrocore/calcInfo'

export const dynamic = 'force-dynamic'
type Ctx = { params: { id: string } }

async function own(id: string) {
  const invite = await currentDemoInvite()
  if (!invite) return { error: NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 }) }
  const calc = await prisma.demoCalc.findFirst({ where: { id, inviteId: invite.id }, select: { id: true } })
  if (!calc) return { error: NextResponse.json({ error: 'Calculation not found.' }, { status: 404 }) }
  return { calc }
}

// body: { name?, info?, data? }
export async function PUT(req: NextRequest, { params }: Ctx) {
  const r = await own(params.id)
  if ('error' in r) return r.error
  const raw = await req.text()
  if (raw.length > MAX_CALC_BYTES) return NextResponse.json({ error: 'This calculation is too large to save.' }, { status: 413 })
  let body: Record<string, unknown> = {}
  try { body = calcData(JSON.parse(raw)) } catch { return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 }) }
  const name = calcName(body.name)
  const calc = await prisma.demoCalc.update({
    where: { id: r.calc.id },
    data: {
      ...(name ? { name } : {}),
      ...(body.info !== undefined ? { info: sanitizeCalcInfo(body.info) as unknown as Prisma.InputJsonValue } : {}),
      ...(body.data !== undefined ? { data: calcData(body.data) as Prisma.InputJsonValue } : {}),
    },
    select: { id: true, name: true, info: true, updatedAt: true },
  })
  return NextResponse.json({ calc })
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const r = await own(params.id)
  if ('error' in r) return r.error
  await prisma.demoCalc.delete({ where: { id: r.calc.id } })
  return NextResponse.json({ ok: true })
}
