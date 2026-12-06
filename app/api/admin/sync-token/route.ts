import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { prisma } from '@/lib/prisma'
import { verifyAdminRequest } from '@/lib/adminAuth'
import { hashToken } from '@/lib/approvals'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const [tok, last] = await Promise.all([
    prisma.setting.findUnique({ where: { key: 'approvalSyncTokenHash' } }),
    prisma.setting.findUnique({ where: { key: 'approvalLastSync' } }),
  ])
  return NextResponse.json({ configured: !!tok, createdAt: tok?.updatedAt || null, lastSync: last?.value || null })
}

// Creates a new token (the old one stops working). The token is shown once and only its hash is stored.
export async function POST(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const token = 'hmis_' + crypto.randomBytes(24).toString('base64url')
  await prisma.setting.upsert({
    where: { key: 'approvalSyncTokenHash' },
    create: { key: 'approvalSyncTokenHash', value: hashToken(token) },
    update: { value: hashToken(token) },
  })
  return NextResponse.json({ token })
}
