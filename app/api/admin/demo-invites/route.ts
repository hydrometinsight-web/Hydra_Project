import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminRequest } from '@/lib/adminAuth'
import { hashCode, newInviteCode } from '@/lib/demoAuth'

export const dynamic = 'force-dynamic'

const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

export async function GET(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) return unauthorized()
  const invites = await prisma.demoInvite.findMany({
    orderBy: { createdAt: 'desc' },
    select: { id: true, codeHint: true, label: true, email: true, uses: true, lastUsedAt: true, revokedAt: true, createdAt: true },
  })
  return NextResponse.json({ invites })
}

// Create an invite. The code is returned once; only its hash is stored.
export async function POST(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) return unauthorized()
  const { label, email } = (await request.json().catch(() => ({}))) as { label?: string; email?: string }
  const name = String(label || '').trim().slice(0, 120)
  if (!name) return NextResponse.json({ error: 'Give the invite a name, for example the person it is for.' }, { status: 400 })
  const mail = email ? String(email).trim().slice(0, 200) : null
  const code = newInviteCode()
  const invite = await prisma.demoInvite.create({
    data: { codeHash: hashCode(code), codeHint: code.slice(-4), label: name, email: mail || null },
    select: { id: true },
  })
  return NextResponse.json({ id: invite.id, code })
}

// Revoke or restore an invite
export async function PATCH(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) return unauthorized()
  const { id, revoked } = (await request.json().catch(() => ({}))) as { id?: string; revoked?: boolean }
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  await prisma.demoInvite.update({ where: { id }, data: { revokedAt: revoked ? new Date() : null } })
  return NextResponse.json({ ok: true })
}
