import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { currentDemoInvite } from '@/lib/demoAuth'
import { sanitizeFlowsheet } from '@/lib/hydrocore/flowsheet'
import { docFrom, emptyDrawing, sanitizeDoc, type CustomSym, type DrawingDoc, type DrawingKind } from '@/lib/hydrocore/drawingModel'
import { pfdDocFromFlowsheet, pidFromPfd } from '@/lib/hydrocore/drawingAuto'

export const dynamic = 'force-dynamic'
const MAX_DRAWINGS = 60

export async function GET() {
  const invite = await currentDemoInvite()
  if (!invite) return NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 })
  const drawings = await prisma.demoDrawing.findMany({
    where: { inviteId: invite.id },
    orderBy: { updatedAt: 'desc' },
    select: { id: true, name: true, kind: true, projectId: true, updatedAt: true },
  })
  return NextResponse.json({ drawings })
}

// body: { kind: 'pfd' | 'pid', name?, from?: 'blank' | 'project' | 'pfd' | 'data', projectId?, pfdId?, data?, client?, drawn? }
export async function POST(req: NextRequest) {
  const invite = await currentDemoInvite()
  if (!invite) return NextResponse.json({ error: 'Sign in with your invite code.' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const kind: DrawingKind = body.kind === 'pid' ? 'pid' : 'pfd'
  const count = await prisma.demoDrawing.count({ where: { inviteId: invite.id } })
  if (count >= MAX_DRAWINGS) return NextResponse.json({ error: `You can keep up to ${MAX_DRAWINGS} drawings in the preview.` }, { status: 400 })

  let pages: DrawingDoc = docFrom(emptyDrawing(kind))
  const asPid = (d: DrawingDoc): DrawingDoc => ({ ...d, sheets: d.sheets.map((s) => ({ ...pidFromPfd(s), id: s.id, name: s.name })) })
  let projectId: string | null = null
  let extras: { customs?: CustomSym[]; logo?: string } = {}
  let name = (typeof body.name === 'string' ? body.name.trim() : '').slice(0, 80)

  // Save as, and a drawing file from the user's computer: the whole document comes with the request
  if (body.from === 'data') {
    if (JSON.stringify(body.data ?? null).length > 900_000) return NextResponse.json({ error: 'This drawing is too large to save.' }, { status: 413 })
    const doc = sanitizeDoc(body.data, kind)
    if (!doc) return NextResponse.json({ error: 'This is not a HydroCore drawing.' }, { status: 400 })
    const own = typeof body.projectId === 'string' ? await prisma.demoProject.findFirst({ where: { id: body.projectId, inviteId: invite.id }, select: { id: true } }) : null
    const d = await prisma.demoDrawing.create({
      data: { inviteId: invite.id, name: name || (kind === 'pfd' ? 'Untitled PFD' : 'Untitled P&ID'), kind, projectId: own?.id ?? null, data: doc as unknown as Prisma.InputJsonValue },
      select: { id: true },
    })
    return NextResponse.json({ id: d.id }, { status: 201 })
  }

  if (body.from === 'project' && typeof body.projectId === 'string') {
    const project = await prisma.demoProject.findFirst({ where: { id: body.projectId, inviteId: invite.id } })
    if (!project) return NextResponse.json({ error: 'Project not found.' }, { status: 404 })
    const fs = sanitizeFlowsheet(project.data)
    const pfd = pfdDocFromFlowsheet(fs)
    pages = kind === 'pfd' ? pfd : asPid(pfd)
    projectId = project.id
    if (!name) name = `${project.name} · ${kind === 'pfd' ? 'PFD' : 'P&ID'}`
  } else if (body.from === 'pfd' && typeof body.pfdId === 'string') {
    const src = await prisma.demoDrawing.findFirst({ where: { id: body.pfdId, inviteId: invite.id } })
    if (!src) return NextResponse.json({ error: 'PFD not found.' }, { status: 404 })
    const doc = sanitizeDoc(src.data, 'pfd')
    const pfd: DrawingDoc = doc ? { v: 2, sheets: doc.sheets } : docFrom(emptyDrawing('pfd'))
    extras = { ...(doc?.customs ? { customs: doc.customs } : {}), ...(doc?.logo ? { logo: doc.logo } : {}) }
    pages = kind === 'pid' ? asPid(pfd) : pfd
    projectId = src.projectId
    if (!name) name = `${src.name.replace(/ · PFD$/, '')} · P&ID`
  }
  if (!name) name = kind === 'pfd' ? 'Untitled PFD' : 'Untitled P&ID'
  const today = new Date().toISOString().slice(0, 10)
  const text = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 60) : '')
  pages = { ...pages, sheets: pages.sheets.map((s) => ({ ...s, title: { ...s.title, date: s.title.date || today, client: text(body.client) || s.title.client, drawn: text(body.drawn) || s.title.drawn } })) }

  const d = await prisma.demoDrawing.create({
    data: { inviteId: invite.id, name: name.slice(0, 80), kind, projectId, data: { ...pages, ...extras } as unknown as Prisma.InputJsonValue },
    select: { id: true },
  })
  return NextResponse.json({ id: d.id }, { status: 201 })
}
