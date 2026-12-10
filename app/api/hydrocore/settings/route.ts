import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { sanitizeSettings } from '@/lib/hydrocore/settings'

export const dynamic = 'force-dynamic'

export async function GET() {
  const invite = await currentDemoInvite()
  if (!invite) return NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 })
  return NextResponse.json({ settings: sanitizeSettings(invite.settings), label: invite.label })
}

export async function PUT(req: NextRequest) {
  const invite = await currentDemoInvite()
  if (!invite) return NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 })
  const raw = await req.text()
  if (raw.length > 8000) return NextResponse.json({ error: 'Settings are too large.' }, { status: 400 })
  let body: unknown = {}
  try { body = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 }) }
  const settings = sanitizeSettings((body as { settings?: unknown }).settings)
  await prisma.demoInvite.update({ where: { id: invite.id }, data: { settings: settings as unknown as Prisma.InputJsonValue } })
  return NextResponse.json({ settings })
}
