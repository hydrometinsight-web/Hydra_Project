// Scheduled publishing: articles with a publishAt in the past are promoted to published.
// Called from the busiest public entry points and from the daily cron, so a scheduled
// article goes live on the first visit after its time.
import { prisma } from '@/lib/prisma'

let lastRun = 0

export async function promoteDueNews(force = false): Promise<number> {
  const now = Date.now()
  if (!force && now - lastRun < 60_000) return 0
  lastRun = now
  try {
    // The publication date shown on the site is createdAt, so it becomes the scheduled time.
    return await prisma.$executeRaw`
      UPDATE "News"
      SET "published" = true, "createdAt" = "publishAt", "publishAt" = NULL, "updatedAt" = NOW()
      WHERE "published" = false AND "publishAt" IS NOT NULL AND "publishAt" <= NOW()`
  } catch (error) {
    console.error('[scheduling] promote failed:', error)
    return 0
  }
}
