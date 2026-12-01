import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { SITE_URL } from '@/lib/email'

async function unsubscribe(token: string) {
  if (!token) return false
  const sub = await prisma.newsletter.findFirst({ where: { token } })
  if (!sub) return false
  if (sub.active) await prisma.newsletter.update({ where: { id: sub.id }, data: { active: false } })
  return true
}

// Link in every newsletter email.
export async function GET(request: NextRequest) {
  try {
    const ok = await unsubscribe(request.nextUrl.searchParams.get('token') || '')
    return NextResponse.redirect(`${SITE_URL}/newsletter/unsubscribed${ok ? '' : '?status=invalid'}`)
  } catch (error) {
    console.error('[newsletter] unsubscribe failed:', error)
    return NextResponse.redirect(`${SITE_URL}/newsletter/unsubscribed?status=error`)
  }
}

// One-click unsubscribe (RFC 8058) used by Gmail / Outlook "Unsubscribe" buttons.
export async function POST(request: NextRequest) {
  try {
    const ok = await unsubscribe(request.nextUrl.searchParams.get('token') || '')
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 })
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
