import { NextRequest, NextResponse } from 'next/server'
import QRCode from 'qrcode'
import { prisma } from '@/lib/prisma'
import { verifyAdminRequest } from '@/lib/adminAuth'
import { newTotpSecret, verifyTotp, otpauthUrl, newBackupCodes, hashBackupCode } from '@/lib/totp'

export const dynamic = 'force-dynamic'

const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

async function currentUser(request: NextRequest) {
  const admin = await verifyAdminRequest(request)
  if (!admin) return null
  return prisma.user.findUnique({ where: { id: admin.userId } })
}

function codeMatches(user: { totpSecret: string | null; backupCodes: string | null }, code: string) {
  if (user.totpSecret && verifyTotp(user.totpSecret, code)) return true
  if (user.backupCodes) return (JSON.parse(user.backupCodes) as string[]).includes(hashBackupCode(code))
  return false
}

// Status of two-factor sign-in for the signed-in admin
export async function GET(request: NextRequest) {
  const user = await currentUser(request)
  if (!user) return unauthorized()
  const left = user.backupCodes ? (JSON.parse(user.backupCodes) as string[]).length : 0
  return NextResponse.json({ enabled: user.totpEnabled, backupCodesLeft: left, email: user.email })
}

// actions: setup | enable | disable | regenerate
export async function POST(request: NextRequest) {
  const user = await currentUser(request)
  if (!user) return unauthorized()
  const { action, code } = (await request.json().catch(() => ({}))) as { action?: string; code?: string }
  const entered = String(code || '').trim()

  if (action === 'setup') {
    if (user.totpEnabled) return NextResponse.json({ error: 'Two-factor sign-in is already on.' }, { status: 400 })
    const secret = newTotpSecret()
    await prisma.user.update({ where: { id: user.id }, data: { totpPendingSecret: secret } })
    const url = otpauthUrl(secret, user.email)
    const qr = await QRCode.toDataURL(url, { margin: 1, width: 240 })
    return NextResponse.json({ secret, otpauth: url, qr })
  }

  if (action === 'enable') {
    if (!user.totpPendingSecret) return NextResponse.json({ error: 'Start the setup first.' }, { status: 400 })
    if (!verifyTotp(user.totpPendingSecret, entered)) {
      return NextResponse.json({ error: 'That code did not match. Check the time on your phone and try the next code.' }, { status: 400 })
    }
    const codes = newBackupCodes()
    await prisma.user.update({
      where: { id: user.id },
      data: {
        totpSecret: user.totpPendingSecret,
        totpPendingSecret: null,
        totpEnabled: true,
        backupCodes: JSON.stringify(codes.map(hashBackupCode)),
      },
    })
    return NextResponse.json({ enabled: true, backupCodes: codes })
  }

  if (action === 'regenerate') {
    if (!user.totpEnabled || !codeMatches(user, entered)) {
      return NextResponse.json({ error: 'Enter a current code from your app.' }, { status: 400 })
    }
    const codes = newBackupCodes()
    await prisma.user.update({ where: { id: user.id }, data: { backupCodes: JSON.stringify(codes.map(hashBackupCode)) } })
    return NextResponse.json({ backupCodes: codes })
  }

  if (action === 'disable') {
    if (!user.totpEnabled || !codeMatches(user, entered)) {
      return NextResponse.json({ error: 'Enter a current code from your app or a backup code.' }, { status: 400 })
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { totpEnabled: false, totpSecret: null, totpPendingSecret: null, backupCodes: null },
    })
    return NextResponse.json({ enabled: false })
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
