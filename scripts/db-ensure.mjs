// Runs during the build, before the app starts using new optional columns.
// Each statement is additive and safe to run on every build (IF NOT EXISTS).
import { PrismaClient } from '@prisma/client'

const statements = [
  // Scheduled newsletter sending (Dec 2026)
  'ALTER TABLE "NewsletterCampaign" ADD COLUMN IF NOT EXISTS "scheduledAt" TIMESTAMP(3)',
  'ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "heroImageUrl" TEXT',
  // Reliable analytics (Nov 2026)
  'ALTER TABLE "PageView" ADD COLUMN IF NOT EXISTS "visitorHash" TEXT',
  'ALTER TABLE "PageView" ADD COLUMN IF NOT EXISTS "referrer" TEXT',
  'ALTER TABLE "PageView" ADD COLUMN IF NOT EXISTS "device" TEXT',
  'CREATE INDEX IF NOT EXISTS "PageView_createdAt_idx" ON "PageView"("createdAt")',
  'CREATE INDEX IF NOT EXISTS "PageView_visitorHash_path_createdAt_idx" ON "PageView"("visitorHash", "path", "createdAt")',
  `CREATE TABLE IF NOT EXISTS "SponsorEvent" (
    "id" TEXT NOT NULL,
    "sponsorId" TEXT NOT NULL,
    "placement" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "path" TEXT,
    "country" TEXT,
    "visitorHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SponsorEvent_pkey" PRIMARY KEY ("id")
  )`,
  'CREATE INDEX IF NOT EXISTS "SponsorEvent_sponsorId_createdAt_idx" ON "SponsorEvent"("sponsorId", "createdAt")',
  'CREATE INDEX IF NOT EXISTS "SponsorEvent_visitorHash_sponsorId_placement_type_createdAt_idx" ON "SponsorEvent"("visitorHash", "sponsorId", "placement", "type", "createdAt")',
  // Email system with double opt-in (Dec 2026)
  'ALTER TABLE "Newsletter" ADD COLUMN IF NOT EXISTS "confirmed" BOOLEAN NOT NULL DEFAULT false',
  'ALTER TABLE "Newsletter" ADD COLUMN IF NOT EXISTS "confirmedAt" TIMESTAMP(3)',
  'ALTER TABLE "Newsletter" ADD COLUMN IF NOT EXISTS "token" TEXT',
  'CREATE UNIQUE INDEX IF NOT EXISTS "Newsletter_token_key" ON "Newsletter"("token")',
  // Signup source tracking (Dec 2026)
  'ALTER TABLE "Newsletter" ADD COLUMN IF NOT EXISTS "source" TEXT',
  // Subscribers who signed up (with the footer consent box) before double opt-in existed count as confirmed.
  `UPDATE "Newsletter" SET "confirmed" = true, "confirmedAt" = "createdAt" WHERE "confirmed" = false AND "confirmedAt" IS NULL AND "createdAt" < TIMESTAMP '2026-12-02 00:00:00'`,
  `UPDATE "Newsletter" SET "token" = md5(random()::text || clock_timestamp()::text || "id") WHERE "token" IS NULL`,
  // HydroCore simulator waitlist (Dec 2026)
  `CREATE TABLE IF NOT EXISTS "Waitlist" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "product" TEXT NOT NULL DEFAULT 'hydrocore',
    "role" TEXT,
    "interest" TEXT,
    "source" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Waitlist_pkey" PRIMARY KEY ("id")
  )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS "Waitlist_email_product_key" ON "Waitlist"("email", "product")',
  'CREATE INDEX IF NOT EXISTS "Waitlist_product_createdAt_idx" ON "Waitlist"("product", "createdAt")',
  // HydroCore demo invite codes (Dec 2026)
  `CREATE TABLE IF NOT EXISTS "DemoInvite" (
    "id" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "codeHint" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "email" TEXT,
    "uses" INTEGER NOT NULL DEFAULT 0,
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DemoInvite_pkey" PRIMARY KEY ("id")
  )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS "DemoInvite_codeHash_key" ON "DemoInvite"("codeHash")',
  `CREATE TABLE IF NOT EXISTS "DemoProject" (
    "id" TEXT NOT NULL,
    "inviteId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DemoProject_pkey" PRIMARY KEY ("id")
  )`,
  'CREATE INDEX IF NOT EXISTS "DemoProject_inviteId_updatedAt_idx" ON "DemoProject"("inviteId", "updatedAt")',
  'ALTER TABLE "DemoInvite" ADD COLUMN IF NOT EXISTS "settings" JSONB',
  // HydroCore PFD / P&ID drawings (Dec 2026)
  `CREATE TABLE IF NOT EXISTS "DemoDrawing" (
    "id" TEXT NOT NULL,
    "inviteId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "projectId" TEXT,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DemoDrawing_pkey" PRIMARY KEY ("id")
  )`,
  'CREATE INDEX IF NOT EXISTS "DemoDrawing_inviteId_updatedAt_idx" ON "DemoDrawing"("inviteId", "updatedAt")',
  // HydroCore drawing library: own symbols, blocks and logo (Dec 2026)
  // Earlier versions of HydroCore drawings (Dec 2026)
  `CREATE TABLE IF NOT EXISTS "DemoDrawingVersion" (
    "id" TEXT NOT NULL,
    "drawingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "label" TEXT,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DemoDrawingVersion_pkey" PRIMARY KEY ("id")
  )`,
  'CREATE INDEX IF NOT EXISTS "DemoDrawingVersion_drawingId_createdAt_idx" ON "DemoDrawingVersion"("drawingId", "createdAt")',
  `CREATE TABLE IF NOT EXISTS "DemoLibrary" (
    "inviteId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DemoLibrary_pkey" PRIMARY KEY ("inviteId")
  )`,
  // HydroCore saved calculations (Dec 2026)
  `CREATE TABLE IF NOT EXISTS "DemoCalc" (
    "id" TEXT NOT NULL,
    "inviteId" TEXT NOT NULL,
    "tool" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "info" JSONB NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DemoCalc_pkey" PRIMARY KEY ("id")
  )`,
  'CREATE INDEX IF NOT EXISTS "DemoCalc_inviteId_updatedAt_idx" ON "DemoCalc"("inviteId", "updatedAt")',
  // HydroCore votes for planned tools (Dec 2026)
  `CREATE TABLE IF NOT EXISTS "DemoToolVote" (
    "id" TEXT NOT NULL,
    "inviteId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DemoToolVote_pkey" PRIMARY KEY ("id")
  )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS "DemoToolVote_inviteId_slug_key" ON "DemoToolVote"("inviteId", "slug")',
  'CREATE INDEX IF NOT EXISTS "DemoToolVote_slug_idx" ON "DemoToolVote"("slug")',
  // Admin security: session revocation, two-factor sign-in, persistent login lockout (Dec 2026)
  'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "tokenVersion" INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "totpSecret" TEXT',
  'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "totpPendingSecret" TEXT',
  'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "totpEnabled" BOOLEAN NOT NULL DEFAULT false',
  'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "backupCodes" TEXT',
  `CREATE TABLE IF NOT EXISTS "LoginAttempt" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "firstAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedUntil" TIMESTAMP(3),
    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("key")
  )`,
  // Scheduled publishing, approval-sheet sync, settings (Dec 2026)
  'ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "publishAt" TIMESTAMP(3)',
  'ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "sourceCode" TEXT',
  'CREATE INDEX IF NOT EXISTS "News_published_publishAt_idx" ON "News"("published", "publishAt")',
  `CREATE TABLE IF NOT EXISTS "ApprovalItem" (
    "code" TEXT NOT NULL,
    "date" TEXT,
    "title" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "summary" TEXT,
    "category" TEXT,
    "importance" INTEGER,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "sheetStatus" TEXT,
    "sheetLink" TEXT,
    "note" TEXT,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ApprovalItem_pkey" PRIMARY KEY ("code")
  )`,
  `CREATE TABLE IF NOT EXISTS "Setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
  )`,
]

const prisma = new PrismaClient()
try {
  for (const sql of statements) {
    await prisma.$executeRawUnsafe(sql)
    console.log('[db-ensure] ok:', sql)
  }
} catch (error) {
  console.error('[db-ensure] failed:', error)
  process.exit(1)
} finally {
  await prisma.$disconnect()
}
