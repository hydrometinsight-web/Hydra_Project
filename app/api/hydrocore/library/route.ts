import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { sanitizeLibrary } from '@/lib/hydrocore/drawingModel'

export const dynamic = 'force-dynamic'

/** Saves the user's own drawing symbols, blocks and logo. body: Library */
export async function PUT(req: NextRequest) {
  const invite = await currentDemoInvite()
  if (!invite) return NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 })
  const raw = await req.text()
  if (raw.length > 900_000) return NextResponse.json({ error: 'Your library is full. Delete some symbols or blocks first.' }, { status: 413 })
  let body: unknown
  try { body = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 }) }
  const data = sanitizeLibrary(body) as unknown as Prisma.InputJsonValue
  await prisma.demoLibrary.upsert({ where: { inviteId: invite.id }, create: { inviteId: invite.id, data }, update: { data } })
  return NextResponse.json({ ok: true })
}
