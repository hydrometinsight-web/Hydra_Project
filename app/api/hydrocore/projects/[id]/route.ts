import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { sanitizeFlowsheet } from '@/lib/hydrocore/flowsheet'

export const dynamic = 'force-dynamic'
type Ctx = { params: { id: string } }

async function own(id: string) {
  const invite = await currentDemoInvite()
  if (!invite) return { error: NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 }) }
  const project = await prisma.demoProject.findFirst({ where: { id, inviteId: invite.id } })
  if (!project) return { error: NextResponse.json({ error: 'Project not found.' }, { status: 404 }) }
  return { project }
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const r = await own(params.id)
  if ('error' in r) return r.error
  return NextResponse.json({ project: r.project })
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const r = await own(params.id)
  if ('error' in r) return r.error
  const body = await req.json().catch(() => ({}))
  const raw = JSON.stringify(body.data ?? null)
  if (raw.length > 400_000) return NextResponse.json({ error: 'This flowsheet is too large to save.' }, { status: 413 })
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : undefined
  const project = await prisma.demoProject.update({
    where: { id: r.project.id },
    data: {
      ...(name ? { name } : {}),
      ...(body.data !== undefined ? { data: sanitizeFlowsheet(body.data) as unknown as Prisma.InputJsonValue } : {}),
    },
    select: { id: true, name: true, updatedAt: true },
  })
  return NextResponse.json({ project })
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const r = await own(params.id)
  if ('error' in r) return r.error
  await prisma.demoProject.delete({ where: { id: r.project.id } })
  return NextResponse.json({ ok: true })
}
