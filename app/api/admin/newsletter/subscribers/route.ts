import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import jwt from 'jsonwebtoken'
import { sanitizeEmail } from '@/lib/validation'
import { confirmationEmail, newToken, sendEmail } from '@/lib/email'

const JWT_SECRET = process.env.NEXTAUTH_SECRET || 'your-secret-key'

function verifyToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null
  try {
    const decoded = jwt.verify(authHeader.substring(7), JWT_SECRET) as { userId: string; role: string }
    return decoded.role === 'admin' ? decoded : null
  } catch {
    return null
  }
}

const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

async function stats() {
  const [total, confirmed, pending, unsubscribed] = await Promise.all([
    prisma.newsletter.count(),
    prisma.newsletter.count({ where: { active: true, confirmed: true } }),
    prisma.newsletter.count({ where: { active: true, confirmed: false } }),
    prisma.newsletter.count({ where: { active: false } }),
  ])
  return { total, confirmed, pending, unsubscribed, active: confirmed + pending, inactive: unsubscribed }
}

export async function GET(request: NextRequest) {
  if (!verifyToken(request)) return unauthorized()
  try {
    const subscribers = await prisma.newsletter.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, email: true, active: true, confirmed: true, confirmedAt: true, createdAt: true, updatedAt: true },
    })
    return NextResponse.json({ subscribers, stats: await stats() })
  } catch (error) {
    console.error('Error fetching subscribers:', error)
    return NextResponse.json({ error: 'Failed to fetch subscribers' }, { status: 500 })
  }
}

// Add a subscriber by hand. Default: pending + confirmation email (double opt-in).
// `confirmed: true` is for people who gave consent another way (e.g. in writing).
export async function POST(request: NextRequest) {
  if (!verifyToken(request)) return unauthorized()
  try {
    const body = (await request.json()) as { email?: string; confirmed?: boolean }
    const email = sanitizeEmail(body.email || '')
    if (!email) return NextResponse.json({ error: 'Valid email is required' }, { status: 400 })

    const existing = await prisma.newsletter.findUnique({ where: { email } })
    if (existing?.active && existing.confirmed) {
      return NextResponse.json({ error: 'This address is already a confirmed subscriber' }, { status: 409 })
    }
    const token = newToken()
    const data = body.confirmed
      ? { active: true, confirmed: true, confirmedAt: new Date(), token }
      : { active: true, confirmed: false, token }
    if (existing) await prisma.newsletter.update({ where: { email }, data })
    else await prisma.newsletter.create({ data: { email, ...data } })

    if (!body.confirmed) {
      const r = await sendEmail({ to: email, ...confirmationEmail(token) })
      if (!r.ok) return NextResponse.json({ message: 'Added, but the confirmation email could not be sent', warning: r.error })
      return NextResponse.json({ message: `Confirmation email sent to ${email}` })
    }
    return NextResponse.json({ message: `${email} added as confirmed` })
  } catch (error) {
    console.error('Error adding subscriber:', error)
    return NextResponse.json({ error: 'Failed to add subscriber' }, { status: 500 })
  }
}

// Row actions: unsubscribe, reactivate, resend (confirmation email).
export async function PATCH(request: NextRequest) {
  if (!verifyToken(request)) return unauthorized()
  try {
    const { ids, action } = (await request.json()) as { ids?: string[]; action?: string }
    if (!ids?.length) return NextResponse.json({ error: 'No subscribers selected' }, { status: 400 })

    if (action === 'unsubscribe') {
      const r = await prisma.newsletter.updateMany({ where: { id: { in: ids } }, data: { active: false } })
      return NextResponse.json({ message: `${r.count} unsubscribed` })
    }
    if (action === 'reactivate') {
      // Only previously confirmed people go straight back on the list; others must confirm again.
      const subs = await prisma.newsletter.findMany({ where: { id: { in: ids } } })
      let back = 0
      let mailed = 0
      for (const s of subs) {
        if (s.confirmed) {
          await prisma.newsletter.update({ where: { id: s.id }, data: { active: true } })
          back++
        } else {
          const token = newToken()
          await prisma.newsletter.update({ where: { id: s.id }, data: { active: true, token } })
          if ((await sendEmail({ to: s.email, ...confirmationEmail(token) })).ok) mailed++
        }
      }
      return NextResponse.json({ message: `${back} reactivated${mailed ? `, ${mailed} sent a new confirmation email` : ''}` })
    }
    if (action === 'resend') {
      const subs = await prisma.newsletter.findMany({ where: { id: { in: ids }, confirmed: false, active: true } })
      let mailed = 0
      for (const s of subs) {
        const token = newToken()
        await prisma.newsletter.update({ where: { id: s.id }, data: { token } })
        if ((await sendEmail({ to: s.email, ...confirmationEmail(token) })).ok) mailed++
      }
      return NextResponse.json({ message: `Confirmation email sent to ${mailed} of ${subs.length} pending subscribers` })
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch (error) {
    console.error('Error updating subscribers:', error)
    return NextResponse.json({ error: 'Failed to update subscribers' }, { status: 500 })
  }
}

// Permanent deletion (GDPR erasure request).
export async function DELETE(request: NextRequest) {
  if (!verifyToken(request)) return unauthorized()
  try {
    const { ids } = (await request.json()) as { ids?: string[] }
    if (!ids?.length) return NextResponse.json({ error: 'No subscribers selected' }, { status: 400 })
    const r = await prisma.newsletter.deleteMany({ where: { id: { in: ids } } })
    return NextResponse.json({ message: `${r.count} deleted permanently` })
  } catch (error) {
    console.error('Error deleting subscribers:', error)
    return NextResponse.json({ error: 'Failed to delete subscribers' }, { status: 500 })
  }
}
