import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminRequest } from '@/lib/adminAuth'
import { approvalQueueCount } from '@/lib/approvals'

export const dynamic = 'force-dynamic'

// Small numbers for the admin sidebar
export async function GET(request: NextRequest) {
  const admin = await verifyAdminRequest(request)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const [user, waitlist, approvals] = await Promise.all([
    prisma.user.findUnique({ where: { id: admin.userId }, select: { name: true, totpEnabled: true } }),
    prisma.waitlist.count({ where: { product: 'hydrocore' } }),
    approvalQueueCount(),
  ])
  return NextResponse.json({ name: user?.name || 'Admin', twoFactor: !!user?.totpEnabled, waitlist, approvals })
}
