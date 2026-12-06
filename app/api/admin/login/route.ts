import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { rateLimit, getClientIdentifier } from '@/lib/rateLimit'
import { sanitizeEmail } from '@/lib/validation'
import { signAdminToken, setAdminCookie } from '@/lib/adminAuth'
import { lockedFor, recordFailure, clearFailures } from '@/lib/loginLockout'
import { verifyTotp, hashBackupCode } from '@/lib/totp'

// Compared against when the email is unknown, so every failed attempt takes the same time
const DUMMY_HASH = '$2a$10$lOIfNtDr71tJtNYS3HVvyuD.Cd6vnEF7AhcKvXxGUuV4EtIXjyLIq'

const tooMany = (seconds: number) =>
  NextResponse.json(
    { error: `Too many failed attempts. Try again in ${Math.max(1, Math.ceil(seconds / 60))} minutes.` },
    { status: 429, headers: { 'Retry-After': String(seconds) } }
  )

export async function POST(request: NextRequest) {
  try {
    const clientId = getClientIdentifier(request)
    const burst = rateLimit(`login:${clientId}`, { windowMs: 15 * 60 * 1000, maxRequests: 10 })
    if (!burst.allowed) return tooMany(Math.ceil((burst.resetTime - Date.now()) / 1000))

    const { email, password, code } = await request.json()
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 })
    }
    const sanitizedEmail = sanitizeEmail(email)
    if (!sanitizedEmail) return NextResponse.json({ error: 'Invalid email format' }, { status: 400 })
    if (typeof password !== 'string' || password.length < 1 || password.length > 128) {
      return NextResponse.json({ error: 'Invalid password' }, { status: 400 })
    }

    const keys = [
      { kind: 'email' as const, value: sanitizedEmail },
      { kind: 'ip' as const, value: clientId },
    ]
    const wait = await lockedFor(keys)
    if (wait > 0) return tooMany(wait)

    const user = await prisma.user.findUnique({ where: { email: sanitizedEmail } })
    // Same answer for unknown email, non-admin and wrong password, so accounts cannot be probed
    const passwordOk = (await bcrypt.compare(password, user?.password || DUMMY_HASH)) && !!user
    if (!user || user.role !== 'admin' || !passwordOk) {
      await recordFailure(keys)
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
    }

    // Second factor
    if (user.totpEnabled && user.totpSecret) {
      if (!code) return NextResponse.json({ requires2fa: true }, { status: 200 })
      const entered = String(code).trim()
      let ok = verifyTotp(user.totpSecret, entered)
      if (!ok && user.backupCodes) {
        const hashes: string[] = JSON.parse(user.backupCodes)
        const h = hashBackupCode(entered)
        if (hashes.includes(h)) {
          ok = true
          await prisma.user.update({
            where: { id: user.id },
            data: { backupCodes: JSON.stringify(hashes.filter((x) => x !== h)) },
          })
        }
      }
      if (!ok) {
        await recordFailure(keys)
        return NextResponse.json({ requires2fa: true, error: 'Invalid code' }, { status: 401 })
      }
    }

    await clearFailures(keys)
    const res = NextResponse.json({
      // The real token lives only in an httpOnly cookie; scripts on the page cannot read it.
      token: 'cookie-session',
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      twoFactor: user.totpEnabled,
    })
    setAdminCookie(res, signAdminToken(user))
    return res
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json({ error: 'Failed to login' }, { status: 500 })
  }
}
