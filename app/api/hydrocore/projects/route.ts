import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { emptyFlowsheet, exampleFlowsheet, sanitizeFlowsheet } from '@/lib/hydrocore/flowsheet'
import { sanitizeInfo } from '@/lib/hydrocore/projectInfo'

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
  // Save as, and a file from the user's computer: the whole flowsheet comes with the request
  if (body.data !== undefined) {
    if (JSON.stringify(body.data).length > 400_000) return NextResponse.json({ error: 'This flowsheet is too large to save.' }, { status: 413 })
    if (!body.data || !Array.isArray(body.data.units)) return NextResponse.json({ error: 'This is not a HydroCore flowsheet.' }, { status: 400 })
    const copy = await prisma.demoProject.create({ data: { inviteId: invite.id, name, data: sanitizeFlowsheet(body.data) as unknown as Prisma.InputJsonValue }, select: { id: true } })
    return NextResponse.json({ id: copy.id }, { status: 201 })
  }
  const base = template === 'example' ? exampleFlowsheet() : emptyFlowsheet()
  const components = Array.isArray(body.components) ? body.components : null
  const info = sanitizeInfo(body.info)
  // Blank projects start with the components picked in the form; the example keeps its own.
  const data = sanitizeFlowsheet({
    ...base,
    ...(template === 'blank' && components && components.length ? { components } : {}),
    ...(info ? { info } : {}),
  })
  const project = await prisma.demoProject.create({ data: { inviteId: invite.id, name, data: data as unknown as Prisma.InputJsonValue }, select: { id: true } })
  return NextResponse.json({ id: project.id }, { status: 201 })
}
