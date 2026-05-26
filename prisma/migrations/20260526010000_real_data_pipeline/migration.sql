-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('verified', 'needs_review', 'secondary_only', 'rejected', 'test_data');

-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('official_site', 'claim_form', 'long_notice', 'admin_page', 'government', 'court', 'discovery', 'news', 'unknown');

-- CreateEnum
CREATE TYPE "LinkStatus" AS ENUM ('ok', 'broken', 'redirected', 'suspicious', 'unknown');

-- CreateEnum
CREATE TYPE "JobType" AS ENUM ('discovery', 'fetch', 'extract', 'verify', 'reverify', 'import', 'paste_html');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('queued', 'running', 'succeeded', 'failed', 'needs_review');

-- CreateEnum
CREATE TYPE "ReviewDecision" AS ENUM ('publish', 'reject', 'needs_more_sources', 'edit');

-- AlterTable (drop legacy verified/published booleans; add new lifecycle fields).
-- `slug` is added nullable first so existing rows can be backfilled before the
-- NOT NULL + UNIQUE constraints are applied.
ALTER TABLE "Settlement" DROP COLUMN "published",
DROP COLUMN "verified",
ADD COLUMN     "adminNotes" TEXT,
ADD COLUMN     "courtDocumentsUrl" TEXT,
ADD COLUMN     "isPublic" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isTestData" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lastScrapedAt" TIMESTAMP(3),
ADD COLUMN     "longFormNoticeUrl" TEXT,
ADD COLUMN     "nextReverifyAt" TIMESTAMP(3),
ADD COLUMN     "publishedAt" TIMESTAMP(3),
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "verificationNotes" TEXT,
ADD COLUMN     "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'needs_review';

-- Backfill slug for any pre-existing rows (use id to guarantee uniqueness).
UPDATE "Settlement" SET "slug" = "id" WHERE "slug" IS NULL;

-- Enforce NOT NULL now that every row has a slug.
ALTER TABLE "Settlement" ALTER COLUMN "slug" SET NOT NULL;

-- CreateTable
CREATE TABLE "SettlementSource" (
    "id" TEXT NOT NULL,
    "settlementId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sourceType" "SourceType" NOT NULL DEFAULT 'unknown',
    "sourceName" TEXT,
    "fetchedAt" TIMESTAMP(3),
    "httpStatus" INTEGER,
    "finalUrlAfterRedirect" TEXT,
    "contentHash" TEXT,
    "rawHtmlSnapshotPath" TEXT,
    "extractedText" TEXT,
    "evidenceJson" JSONB,
    "isOfficial" BOOLEAN NOT NULL DEFAULT false,
    "linkStatus" "LinkStatus" NOT NULL DEFAULT 'unknown',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SettlementSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IngestionJob" (
    "id" TEXT NOT NULL,
    "jobType" "JobType" NOT NULL,
    "inputUrl" TEXT,
    "inputPayload" JSONB,
    "status" "JobStatus" NOT NULL DEFAULT 'queued',
    "errorMessage" TEXT,
    "outputPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "IngestionJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExtractionRun" (
    "id" TEXT NOT NULL,
    "settlementSourceId" TEXT,
    "modelName" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "extractedJson" JSONB,
    "validationErrors" JSONB,
    "confidenceScore" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExtractionRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminReview" (
    "id" TEXT NOT NULL,
    "settlementId" TEXT NOT NULL,
    "reviewerId" TEXT,
    "decision" "ReviewDecision" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LinkCheck" (
    "id" TEXT NOT NULL,
    "settlementId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "statusCode" INTEGER,
    "ok" BOOLEAN NOT NULL DEFAULT false,
    "finalUrl" TEXT,
    "errorMessage" TEXT,

    CONSTRAINT "LinkCheck_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SettlementSource_settlementId_idx" ON "SettlementSource"("settlementId");

-- CreateIndex
CREATE INDEX "SettlementSource_contentHash_idx" ON "SettlementSource"("contentHash");

-- CreateIndex
CREATE INDEX "IngestionJob_status_idx" ON "IngestionJob"("status");

-- CreateIndex
CREATE INDEX "IngestionJob_jobType_idx" ON "IngestionJob"("jobType");

-- CreateIndex
CREATE INDEX "ExtractionRun_settlementSourceId_idx" ON "ExtractionRun"("settlementSourceId");

-- CreateIndex
CREATE INDEX "AdminReview_settlementId_idx" ON "AdminReview"("settlementId");

-- CreateIndex
CREATE INDEX "LinkCheck_settlementId_idx" ON "LinkCheck"("settlementId");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_slug_key" ON "Settlement"("slug");

-- CreateIndex
CREATE INDEX "Settlement_verificationStatus_idx" ON "Settlement"("verificationStatus");

-- CreateIndex
CREATE INDEX "Settlement_isPublic_idx" ON "Settlement"("isPublic");

-- CreateIndex
CREATE INDEX "Settlement_nextReverifyAt_idx" ON "Settlement"("nextReverifyAt");

-- AddForeignKey
ALTER TABLE "SettlementSource" ADD CONSTRAINT "SettlementSource_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExtractionRun" ADD CONSTRAINT "ExtractionRun_settlementSourceId_fkey" FOREIGN KEY ("settlementSourceId") REFERENCES "SettlementSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminReview" ADD CONSTRAINT "AdminReview_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LinkCheck" ADD CONSTRAINT "LinkCheck_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
