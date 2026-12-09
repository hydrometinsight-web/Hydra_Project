import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { emptyFlowsheet, exampleFlowsheet } from '@/lib/hydrocore/flowsheet'

export const dynamic = 'force-dynamic'
const MAX_PROJECTS = 50

export async function GET() {
  const invite = await currentDemoInvite()
  if (!invite) return NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 })
  const projects = await prisma.demoProject.findMany({
    where: { inviteId: invite.id },
    orderBy: { updatedAt: 'desc' },
    select: { id: true, name: true, createdAt: true, updatedAt: true },
  })
  return NextResponse.json({ projects })
}

export async function POST(req: NextRequest) {
  const invite = await currentDemoInvite()
  if (!invite) return NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const template = body.template === 'example' ? 'example' : 'blank'
  const name = (typeof body.name === 'string' ? body.name.trim() : '').slice(0, 80) ||
    (template === 'example' ? 'Example · Cu heap leach + SX/EW' : 'Untitled flowsheet')
  const count = await prisma.demoProject.count({ where: { inviteId: invite.id } })
  if (count >= MAX_PROJECTS) return NextResponse.json({ error: `You can keep up to ${MAX_PROJECTS} projects in the preview.` }, { status: 400 })
  const data = template === 'example' ? exampleFlowsheet() : emptyFlowsheet()
  const project = await prisma.demoProject.create({ data: { inviteId: invite.id, name, data: data as unknown as Prisma.InputJsonValue }, select: { id: true } })
  return NextResponse.json({ id: project.id }, { status: 201 })
}
