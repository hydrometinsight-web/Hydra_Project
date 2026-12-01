import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { SITE_URL } from '@/lib/email'

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') || ''
  if (!token) return NextResponse.redirect(`${SITE_URL}/newsletter/confirmed?status=invalid`)
  try {
    const sub = await prisma.newsletter.findFirst({ where: { token } })
    if (!sub) return NextResponse.redirect(`${SITE_URL}/newsletter/confirmed?status=invalid`)
    if (!sub.confirmed || !sub.active) {
      await prisma.newsletter.update({
        where: { id: sub.id },
        data: { confirmed: true, active: true, confirmedAt: new Date() },
      })
    }
    return NextResponse.redirect(`${SITE_URL}/newsletter/confirmed`)
  } catch (error) {
    console.error('[newsletter] confirm failed:', error)
    return NextResponse.redirect(`${SITE_URL}/newsletter/confirmed?status=error`)
  }
}
