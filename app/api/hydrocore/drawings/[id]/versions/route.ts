import { NextRequest, NextResponse } from 'next/server'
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
  return { drawing }
}

/** The list, or with ?v= one version with its content. */
export async function GET(req: NextRequest, { params }: Ctx) {
  const r = await own(params.id)
  if ('error' in r) return r.error
  const v = req.nextUrl.searchParams.get('v')
  if (v) {
    const x = await prisma.demoDrawingVersion.findFirst({ where: { id: v, drawingId: r.drawing.id } })
    if (!x) return NextResponse.json({ error: 'This version is no longer available.' }, { status: 404 })
    return NextResponse.json({ version: { ...x, data: sanitizeDoc(x.data, r.drawing.kind as DrawingKind) } })
  }
  const all = await prisma.demoDrawingVersion.findMany({ where: { drawingId: r.drawing.id }, orderBy: { createdAt: 'desc' }, take: 60 })
  return NextResponse.json({
    versions: all.map((x: { id: string; name: string; label: string | null; createdAt: Date; data: unknown }) => {
      const s = ((x.data as { sheets?: { items?: unknown[]; lines?: unknown[]; title?: { rev?: string } }[] } | null)?.sheets) ?? []
      return { id: x.id, name: x.name, label: x.label, createdAt: x.createdAt, sheets: s.length, items: s.reduce((n, q) => n + (q.items?.length ?? 0), 0), lines: s.reduce((n, q) => n + (q.lines?.length ?? 0), 0), revs: Array.from(new Set(s.map((q) => q.title?.rev).filter(Boolean))).join(', ') }
    }),
  })
}

/** Keeps the drawing as it is saved now, under a name. body: { label } */
export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(params.id)
  if ('error' in r) return r.error
  const body = await req.json().catch(() => ({}))
  const label = typeof body.label === 'string' ? body.label.trim().slice(0, 60) : ''
  if (!label) return NextResponse.json({ error: 'Give the version a name.' }, { status: 400 })
  const v = await keepVersion(r.drawing, label)
  return v ? NextResponse.json({ id: v.id }, { status: 201 }) : NextResponse.json({ error: 'There is nothing to keep yet. Save the drawing first.' }, { status: 400 })
}
