import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminRequest, clearAdminCookie } from '@/lib/adminAuth'

// "Sign out everywhere": every token issued before now stops working on every device.
export async function DELETE(request: NextRequest) {
  const admin = await verifyAdminRequest(request)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await prisma.user.update({ where: { id: admin.userId }, data: { tokenVersion: { increment: 1 } } })
  const res = NextResponse.json({ success: true })
  clearAdminCookie(res)
  return res
}
