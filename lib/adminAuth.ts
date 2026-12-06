// Admin authentication: one place for the secret, the session cookie and token checks.
import { NextRequest, NextResponse } from 'next/server'
import jwt from 'jsonwebtoken'
import { prisma } from '@/lib/prisma'

export const ADMIN_COOKIE = 'hmi_admin'
export const SESSION_SECONDS = 60 * 60 // 1 hour; the client also signs out after 15 min idle / 30 min total

export interface AdminClaims {
  userId: string
  role: string
  tv: number
}

/** The signing secret. There is deliberately no fallback: a missing secret must fail closed. */
export function getJwtSecret(): string {
  const s = process.env.NEXTAUTH_SECRET
  if (!s || s === 'your-secret-key') {
    throw new Error('NEXTAUTH_SECRET is not set; admin authentication is disabled.')
  }
  return s
}

export function signAdminToken(user: { id: string; role: string; tokenVersion: number }) {
  return jwt.sign({ userId: user.id, role: user.role, tv: user.tokenVersion }, getJwtSecret(), {
    expiresIn: SESSION_SECONDS,
  })
}

export function setAdminCookie(res: NextResponse, token: string) {
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_SECONDS,
  })
}

export function clearAdminCookie(res: NextResponse) {
  res.cookies.set(ADMIN_COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 0 })
}

/**
 * Returns the admin's claims when the request carries a valid session cookie, otherwise null.
 * The token is checked against the database, so signing out (or "sign out everywhere")
 * revokes every earlier token immediately.
 */
export async function verifyAdminRequest(request: NextRequest): Promise<{ userId: string; role: string } | null> {
  const token = request.cookies.get(ADMIN_COOKIE)?.value
  if (!token) return null
  let claims: AdminClaims
  try {
    claims = jwt.verify(token, getJwtSecret()) as AdminClaims
  } catch {
    return null
  }
  if (claims.role !== 'admin' || typeof claims.tv !== 'number') return null
  const user = await prisma.user.findUnique({
    where: { id: claims.userId },
    select: { id: true, role: true, tokenVersion: true },
  })
  if (!user || user.role !== 'admin' || user.tokenVersion !== claims.tv) return null
  return { userId: user.id, role: user.role }
}
