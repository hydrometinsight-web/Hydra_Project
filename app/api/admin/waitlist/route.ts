import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.NEXTAUTH_SECRET || 'your-secret-key'

function isAdmin(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false
  try {
    const decoded = jwt.verify(authHeader.substring(7), JWT_SECRET) as { role: string }
    return decoded.role === 'admin'
  } catch {
    return false
  }
}

// GET /api/admin/waitlist?product=hydrocore — signups, newest first
export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const product = request.nextUrl.searchParams.get('product') || 'hydrocore'
  const [total, entries] = await Promise.all([
    prisma.waitlist.count({ where: { product } }),
    prisma.waitlist.findMany({ where: { product }, orderBy: { createdAt: 'desc' }, take: 1000 }),
  ])
  return NextResponse.json({ product, total, entries })
}
