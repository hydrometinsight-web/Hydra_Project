// Access to the invite-only HydroCore demo. Visitors enter an invite code once; the session
// cookie lasts 30 days and stops working as soon as the code is revoked in the admin panel.
import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import { prisma } from '@/lib/prisma'
import { getJwtSecret } from '@/lib/adminAuth'

export const DEMO_COOKIE = 'hmi_demo'
export const DEMO_SESSION_SECONDS = 60 * 60 * 24 * 30
const AUDIENCE = 'hydrocore-demo'

// No 0/O, 1/I/L, so codes are easy to read out and type.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function newInviteCode() {
  const pick = (n: number) => Array.from(crypto.randomBytes(n), (b) => ALPHABET[b % ALPHABET.length]).join('')
  return `HC-${pick(4)}-${pick(4)}`
}

export const normaliseCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')
export const hashCode = (code: string) => crypto.createHash('sha256').update(normaliseCode(code)).digest('hex')

export function signDemoToken(inviteId: string) {
  return jwt.sign({ inv: inviteId }, getJwtSecret(), { audience: AUDIENCE, expiresIn: DEMO_SESSION_SECONDS })
}

/** The invite behind a session cookie, or null when the cookie is missing, expired or revoked. */
export async function demoInviteFromToken(token: string | undefined | null) {
  if (!token) return null
  try {
    const { inv } = jwt.verify(token, getJwtSecret(), { audience: AUDIENCE }) as { inv: string }
    const invite = await prisma.demoInvite.findUnique({ where: { id: inv }, select: { id: true, label: true, revokedAt: true, settings: true } })
    return invite && !invite.revokedAt ? invite : null
  } catch {
    return null
  }
}

/** Invite id in a valid session cookie. Not proof of access: the invite may have been revoked since, so check it before showing anything. */
export function inviteIdFromToken(token: string | undefined | null): string | null {
  if (!token) return null
  try {
    return (jwt.verify(token, getJwtSecret(), { audience: AUDIENCE }) as { inv: string }).inv || null
  } catch {
    return null
  }
}

/** The signed-in demo invite for a route handler or server component, or null. */
export async function currentDemoInvite() {
  const { cookies } = await import('next/headers')
  return demoInviteFromToken(cookies().get(DEMO_COOKIE)?.value)
}
