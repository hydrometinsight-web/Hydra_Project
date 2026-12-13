import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { rateLimit, getClientIdentifier } from '@/lib/rateLimit'
import { sanitizeEmail } from '@/lib/validation'
import { confirmationEmail, newToken, sendEmail } from '@/lib/email'

const CHECK_INBOX = 'Almost done: check your inbox and click the link to confirm your subscription.'

// Double opt-in: a new signup is stored unconfirmed and receives a confirmation email.
export async function POST(request: NextRequest) {
  try {
    const clientId = getClientIdentifier(request)
    const rateLimitResult = rateLimit(`newsletter:${clientId}`, { windowMs: 60 * 1000, maxRequests: 5 })
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { error: 'Too many subscription attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000).toString() } }
      )
    }

    const { email, source: rawSource } = await request.json()
    // Signup source for tracking: short lowercase slug only, anything else is dropped
    const source = typeof rawSource === 'string' && /^[a-z0-9-]{1,40}$/.test(rawSource) ? rawSource : null
    if (!email) return NextResponse.json({ error: 'Email is required' }, { status: 400 })

    const sanitizedEmail = sanitizeEmail(email)
    if (!sanitizedEmail) return NextResponse.json({ error: 'Valid email is required' }, { status: 400 })

    const existing = await prisma.newsletter.findUnique({ where: { email: sanitizedEmail } })

    if (existing?.active && existing.confirmed) {
      return NextResponse.json({ message: 'You are already subscribed to our newsletter' }, { status: 200 })
    }

    const token = newToken()
    if (existing) {
      await prisma.newsletter.update({
        where: { email: sanitizedEmail },
        data: { token, confirmed: false, active: true, ...(existing.source || !source ? {} : { source }) },
      })
    } else {
      await prisma.newsletter.create({ data: { email: sanitizedEmail, active: true, confirmed: false, token, source } })
    }

    const mail = confirmationEmail(token)
    const sent = await sendEmail({ to: sanitizedEmail, ...mail })
    if (!sent.ok && !('skipped' in sent && sent.skipped)) {
      console.error('[newsletter] confirmation email failed:', sent.error)
      return NextResponse.json({ error: 'Could not send the confirmation email. Please try again later.' }, { status: 502 })
    }

    return NextResponse.json({ message: CHECK_INBOX }, { status: existing ? 200 : 201 })
  } catch (error) {
    console.error('Error subscribing to newsletter:', error)
    return NextResponse.json({ error: 'Failed to subscribe to newsletter' }, { status: 500 })
  }
}
