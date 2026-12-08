import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { rateLimit, getClientIdentifier } from '@/lib/rateLimit'
import { DEMO_COOKIE, DEMO_SESSION_SECONDS, hashCode, normaliseCode, signDemoToken } from '@/lib/demoAuth'

export const dynamic = 'force-dynamic'

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge,
})

// Sign in with an invite code
export async function POST(request: NextRequest) {
  const limit = rateLimit(`demo-login:${getClientIdentifier(request)}`, { windowMs: 15 * 60_000, maxRequests: 10 })
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a few minutes and try again.' }, { status: 429 })
  }
  const { code } = (await request.json().catch(() => ({}))) as { code?: string }
  if (!code || normaliseCode(code).length < 8) {
    return NextResponse.json({ error: 'Enter the invite code from your email.' }, { status: 400 })
  }
  const invite = await prisma.demoInvite.findUnique({ where: { codeHash: hashCode(code) } })
  if (!invite || invite.revokedAt) {
    return NextResponse.json({ error: 'That code is not valid. Check it, or ask us for a new one.' }, { status: 401 })
  }
  await prisma.demoInvite.update({ where: { id: invite.id }, data: { uses: { increment: 1 }, lastUsedAt: new Date() } })
  const res = NextResponse.json({ ok: true })
  res.cookies.set(DEMO_COOKIE, signDemoToken(invite.id), cookieOptions(DEMO_SESSION_SECONDS))
  return res
}

// Sign out
export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  res.cookies.set(DEMO_COOKIE, '', cookieOptions(0))
  return res
}
