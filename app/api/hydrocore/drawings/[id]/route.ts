import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { sanitizeDoc, type DrawingKind } from '@/lib/hydrocore/drawingModel'
import { keepVersion } from '@/lib/hydrocore/versions'

export const dynamic = 'force-dynamic'
type Ctx = { params: { id: string } }

async function own(id: string) {
  const invite = await currentDemoInvite()
  if (!invite) return { error: NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 }) }
  const drawing = await prisma.demoDrawing.findFirst({ where: { id, inviteId: invite.id } })
  if (!drawing) return { error: NextResponse.json({ error: 'Drawing not found.' }, { status: 404 }) }
  return { drawing, invite }
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const r = await own(params.id)
  if ('error' in r) return r.error
  return NextResponse.json({ drawing: r.drawing })
}

// body: { name?, data?, projectId? (string to link, null to unlink), base? (updatedAt the sender started from), force? }
export async function PUT(req: NextRequest, { params }: Ctx) {
  const r = await own(params.id)
  if ('error' in r) return r.error
  const body = await req.json().catch(() => ({}))
  const raw = JSON.stringify(body.data ?? null)
  if (raw.length > 900_000) return NextResponse.json({ error: 'This drawing is too large to save.' }, { status: 413 })
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : undefined
  let projectId: string | null | undefined
  if (body.projectId === null) projectId = null
  else if (typeof body.projectId === 'string') {
    const p = await prisma.demoProject.findFirst({ where: { id: body.projectId, inviteId: r.invite.id }, select: { id: true } })
    if (!p) return NextResponse.json({ error: 'Project not found.' }, { status: 404 })
    projectId = p.id
  }
  const data = body.data !== undefined ? sanitizeDoc(body.data, r.drawing.kind as DrawingKind) : undefined
  // Saved meanwhile from another computer: nothing is replaced until the user has chosen
  const newer = typeof body.base === 'string' && +new Date(r.drawing.updatedAt) > +new Date(body.base)
  if (data && newer && !body.force) return NextResponse.json({ error: 'This drawing was changed on another computer.', changed: r.drawing.updatedAt }, { status: 409 })
  if (data && newer) await keepVersion(r.drawing, 'Saved on another computer')
  // What is about to be replaced stays available, at most once in ten minutes
  if (data) await keepVersion(r.drawing).catch(() => null)
  const drawing = await prisma.demoDrawing.update({
    where: { id: r.drawing.id },
    data: {
      ...(name ? { name } : {}),
      ...(projectId !== undefined ? { projectId } : {}),
      ...(data ? { data: data as unknown as Prisma.InputJsonValue } : {}),
    },
    select: { id: true, name: true, projectId: true, updatedAt: true },
  })
  return NextResponse.json({ drawing })
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const r = await own(params.id)
  if ('error' in r) return r.error
  await prisma.demoDrawing.delete({ where: { id: r.drawing.id } })
  await prisma.demoDrawingVersion.deleteMany({ where: { drawingId: r.drawing.id } }).catch(() => null)
  return NextResponse.json({ ok: true })
}
