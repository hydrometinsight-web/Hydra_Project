import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminRequest, clearAdminCookie } from '@/lib/adminAuth'

// Signing out revokes every token issued so far for this admin, on every device.
export async function POST(request: NextRequest) {
  const res = NextResponse.json({ success: true, message: 'Logged out successfully' })
  try {
    const admin = await verifyAdminRequest(request)
    if (admin) {
      await prisma.user.update({ where: { id: admin.userId }, data: { tokenVersion: { increment: 1 } } })
    }
  } catch (error) {
    console.error('Error during logout:', error)
  }
  clearAdminCookie(res)
  return res
}
