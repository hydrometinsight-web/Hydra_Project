import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminRequest } from '@/lib/adminAuth'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const admin = await verifyAdminRequest(request)
    if (!admin) return NextResponse.json({ valid: false, error: 'Invalid or expired session' }, { status: 401 })
    return NextResponse.json({ valid: true, user: admin })
  } catch (error) {
    console.error('Error verifying session:', error)
    return NextResponse.json({ valid: false, error: 'Verification failed' }, { status: 500 })
  }
}
