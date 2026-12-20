import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminRequest } from '@/lib/adminAuth'
import { listBackups, open } from '@/lib/backup'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Decrypts one backup and returns it as a JSON file. Admins only.
export async function GET(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const pathname = request.nextUrl.searchParams.get('p') || ''
  const found = (await listBackups()).find((b) => b.pathname === pathname)
  if (!found) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const sealed = Buffer.from(await (await fetch(found.url, { cache: 'no-store' })).arrayBuffer())
  const json = open(sealed)
  const name = pathname.replace(/^backups\//, '').replace(/\.hmib$/, '') + '.json'
  return new NextResponse(new Uint8Array(json), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  })
}
