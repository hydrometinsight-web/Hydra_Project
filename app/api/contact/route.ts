import { NextRequest, NextResponse } from 'next/server'
import { CONTACT_TO, emailConfigured, escapeHtml, layout, sendEmail } from '@/lib/email'

// Simple rate limiting (in-memory, resets on server restart)
const rateLimitMap = new Map<string, { count: number; resetTime: number }>()

const RATE_LIMIT = 5 // Max 5 requests
const RATE_LIMIT_WINDOW = 15 * 60 * 1000 // 15 minutes

function getRateLimitKey(request: NextRequest): string {
  const fromPlatform = request.ip || request.headers.get('x-real-ip')
  if (fromPlatform) return fromPlatform.trim()
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const hops = forwarded.split(',').map((s) => s.trim()).filter(Boolean)
    if (hops.length) return hops[hops.length - 1]
  }
  return 'unknown'
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const record = rateLimitMap.get(ip)

  if (!record || now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW })
    return true
  }

  if (record.count >= RATE_LIMIT) {
    return false
  }

  record.count++
  return true
}

function sanitizeString(input: string): string {
  return input
    .trim()
    .replace(/[<>]/g, '')
    .slice(0, 1000)
}

function sanitizeEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, 255)
}

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip = getRateLimitKey(request)
    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      )
    }

    const body = await request.json()
    const { name, email, subject, message } = body

    // Validation
    if (!name || !email || !subject || !message) {
      return NextResponse.json(
        { error: 'All fields are required.' },
        { status: 400 }
      )
    }

    // Sanitize inputs
    const sanitizedName = sanitizeString(name)
    const sanitizedEmail = sanitizeEmail(email)
    const sanitizedSubject = sanitizeString(subject)
    const sanitizedMessage = sanitizeString(message)

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(sanitizedEmail)) {
      return NextResponse.json(
        { error: 'Invalid email address.' },
        { status: 400 }
      )
    }

    if (emailConfigured()) {
      const sent = await sendEmail({
        to: CONTACT_TO,
        replyTo: sanitizedEmail,
        subject: `[Contact] ${sanitizedSubject}`,
        html: layout(
          `<p style="margin:0 0 10px"><strong>From:</strong> ${escapeHtml(sanitizedName)} &lt;${escapeHtml(sanitizedEmail)}&gt;</p>
<p style="margin:0 0 10px"><strong>Subject:</strong> ${escapeHtml(sanitizedSubject)}</p>
<div style="white-space:pre-wrap;border-left:3px solid #a3e635;padding-left:12px">${escapeHtml(sanitizedMessage)}</div>`
        ),
        text: `From: ${sanitizedName} <${sanitizedEmail}>\nSubject: ${sanitizedSubject}\n\n${sanitizedMessage}`,
      })
      if (!sent.ok) {
        console.error('[contact] email failed:', sent.error)
        return NextResponse.json({ error: 'Your message could not be sent. Please email hello@hydrometinsight.com.' }, { status: 502 })
      }
    } else {
      console.log('Contact form submission received (email not configured)')
    }

    return NextResponse.json(
      { 
        message: 'Thank you for your message. We will get back to you soon!',
        success: true 
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('Contact form error:', error)
    return NextResponse.json(
      { error: 'An error occurred. Please try again later.' },
      { status: 500 }
    )
  }
}

