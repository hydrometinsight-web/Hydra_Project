import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminRequest } from '@/lib/adminAuth'
import { listBackups, runBackup } from '@/lib/backup'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

export async function GET(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const backups = await listBackups()
  return NextResponse.json({ backups: backups.map(({ url, ...b }) => b) })
}

// Back up now
export async function POST(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    return NextResponse.json(await runBackup({ reason: 'manual' }))
  } catch (error) {
    console.error('[backup] manual backup failed:', error)
    return NextResponse.json({ error: 'Backup failed' }, { status: 500 })
  }
}
