import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { rateLimit, getClientIdentifier } from '@/lib/rateLimit'
import { sanitizeEmail, sanitizeString } from '@/lib/validation'

const PRODUCTS = new Set(['hydrocore'])

// Product waitlist signup. Stores the email once per product; repeat signups are answered the same way.
export async function POST(request: NextRequest) {
  try {
    const clientId = getClientIdentifier(request)
    const limit = rateLimit(`waitlist:${clientId}`, { windowMs: 60 * 1000, maxRequests: 5 })
    if (!limit.allowed) {
      return NextResponse.json({ error: 'Too many attempts. Please try again in a minute.' }, { status: 429 })
    }

    const body = await request.json().catch(() => ({}))
    // Honeypot: real visitors never fill this hidden field
    if (body.website) return NextResponse.json({ message: "You're on the list." }, { status: 200 })

    const email = sanitizeEmail(String(body.email || ''))
    if (!email) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })

    const product = PRODUCTS.has(body.product) ? body.product : 'hydrocore'
    const role = body.role ? sanitizeString(String(body.role), 80) : null
    const interest = body.interest ? sanitizeString(String(body.interest), 200) : null
    const source = body.source ? sanitizeString(String(body.source), 40) : null

    await prisma.waitlist.upsert({
      where: { email_product: { email, product } },
      create: { email, product, role, interest, source },
      update: { ...(role ? { role } : {}), ...(interest ? { interest } : {}) },
    })

    return NextResponse.json({ message: "You're on the list. We'll email you when HydroCore opens." }, { status: 201 })
  } catch (error) {
    console.error('[waitlist] signup failed:', error)
    return NextResponse.json({ error: 'Something went wrong. Please try again later.' }, { status: 500 })
  }
}
