// Encrypted database backups stored in Vercel Blob.
// Each backup is a gzip'd JSON dump of every content table, sealed with AES-256-GCM.
// The key comes from BACKUP_KEY, or is derived from NEXTAUTH_SECRET when BACKUP_KEY is not set.
import crypto from 'crypto'
import zlib from 'zlib'
import { put, list, del } from '@vercel/blob'
import { prisma } from '@/lib/prisma'

const PREFIX = 'backups/'
const KEEP_DAYS = 30
const MAGIC = Buffer.from('HMIB1')
// Same store as image uploads; this project names its token codejunx_READ_WRITE_TOKEN.
const token = () => process.env.BLOB_READ_WRITE_TOKEN || process.env.codejunx_READ_WRITE_TOKEN

function key(): Buffer {
  const base = process.env.BACKUP_KEY || process.env.NEXTAUTH_SECRET
  if (!base) throw new Error('No BACKUP_KEY or NEXTAUTH_SECRET; refusing to write unencrypted backups.')
  return Buffer.from(crypto.hkdfSync('sha256', base, 'hydrometinsight-backup', 'aes-256-gcm v1', 32))
}

export function seal(plain: Buffer): Buffer {
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const body = Buffer.concat([c.update(zlib.gzipSync(plain)), c.final()])
  return Buffer.concat([MAGIC, iv, c.getAuthTag(), body])
}

export function open(sealed: Buffer): Buffer {
  if (!sealed.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('Not a HydroMetInsight backup')
  const iv = sealed.subarray(5, 17)
  const tag = sealed.subarray(17, 33)
  const d = crypto.createDecipheriv('aes-256-gcm', key(), iv)
  d.setAuthTag(tag)
  return zlib.gunzipSync(Buffer.concat([d.update(sealed.subarray(33)), d.final()]))
}

// Every table that holds content or audience data. Short-lived security rows are left out.
async function dump() {
  const [users, categories, news, newsTags, tags, techInsights, techInsightTags, events, comments, commentLikes,
    questions, newsletter, campaigns, waitlist, sponsors, calculatorSponsors, sponsorEvents, pageViews, approvals, demoInvites, demoProjects] =
    await Promise.all([
      prisma.user.findMany({ select: { id: true, email: true, name: true, role: true, createdAt: true, updatedAt: true } }),
      prisma.category.findMany(),
      prisma.news.findMany(),
      prisma.newsTag.findMany(),
      prisma.tag.findMany(),
      prisma.techInsight.findMany(),
      prisma.techInsightTag.findMany(),
      prisma.event.findMany(),
      prisma.comment.findMany(),
      prisma.commentLike.findMany(),
      prisma.question.findMany(),
      prisma.newsletter.findMany(),
      prisma.newsletterCampaign.findMany(),
      prisma.waitlist.findMany(),
      prisma.sponsor.findMany(),
      prisma.calculatorSponsor.findMany(),
      prisma.sponsorEvent.findMany(),
      prisma.pageView.findMany(),
      prisma.approvalItem.findMany(),
      prisma.demoInvite.findMany(),
      prisma.demoProject.findMany(),
    ])
  const tables = { users, categories, news, newsTags, tags, techInsights, techInsightTags, events, comments, commentLikes,
    questions, newsletter, campaigns, waitlist, sponsors, calculatorSponsors, sponsorEvents, pageViews, approvals, demoInvites, demoProjects }
  const counts = Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, (v as unknown[]).length]))
  return { format: 'hydrometinsight-backup', version: 1, createdAt: new Date().toISOString(), counts, tables }
}

export type BackupInfo = { pathname: string; url: string; size: number; uploadedAt: string }

export async function listBackups(): Promise<BackupInfo[]> {
  const { blobs } = await list({ prefix: PREFIX, limit: 200, token: token() })
  return blobs
    .map((b) => ({ pathname: b.pathname, url: b.url, size: b.size, uploadedAt: new Date(b.uploadedAt).toISOString() }))
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
}

/** Creates a backup unless one was made in the last `minHours` hours. */
export async function runBackup(opts: { minHours?: number; reason?: string } = {}) {
  const existing = await listBackups()
  const minHours = opts.minHours ?? 0
  if (minHours > 0 && existing[0] && Date.now() - Date.parse(existing[0].uploadedAt) < minHours * 3600_000) {
    return { skipped: true, latest: existing[0] }
  }
  const data = await dump()
  const sealed = seal(Buffer.from(JSON.stringify(data)))
  const stamp = data.createdAt.replace(/[:.]/g, '-')
  const blob = await put(`${PREFIX}${stamp}-${opts.reason || 'auto'}.hmib`, sealed, {
    access: 'public', // the file is encrypted; the URL alone reveals nothing
    addRandomSuffix: true,
    contentType: 'application/octet-stream',
    token: token(),
  })
  // Retention
  const cutoff = Date.now() - KEEP_DAYS * 86400_000
  const old = existing.filter((b) => Date.parse(b.uploadedAt) < cutoff)
  if (old.length) await del(old.map((b) => b.url), { token: token() })
  await prisma.setting.upsert({
    where: { key: 'lastBackupAt' },
    create: { key: 'lastBackupAt', value: data.createdAt },
    update: { value: data.createdAt },
  })
  return { skipped: false, pathname: blob.pathname, size: sealed.length, counts: data.counts, removed: old.length }
}
