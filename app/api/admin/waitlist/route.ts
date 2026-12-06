import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminRequest } from '@/lib/adminAuth'



// GET /api/admin/waitlist?product=hydrocore — signups, newest first
export async function GET(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const product = request.nextUrl.searchParams.get('product') || 'hydrocore'
  const [total, entries] = await Promise.all([
    prisma.waitlist.count({ where: { product } }),
    prisma.waitlist.findMany({ where: { product }, orderBy: { createdAt: 'desc' }, take: 1000 }),
  ])
  return NextResponse.json({ product, total, entries })
}
