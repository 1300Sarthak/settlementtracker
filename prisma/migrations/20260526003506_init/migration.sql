-- CreateEnum
CREATE TYPE "SettlementStatus" AS ENUM ('open', 'pending', 'closed', 'paid', 'unknown');

-- CreateEnum
CREATE TYPE "ProofRequired" AS ENUM ('yes', 'no', 'optional', 'unknown');

-- CreateEnum
CREATE TYPE "EvidenceSourceType" AS ENUM ('upload', 'gmail', 'csv', 'manual');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('saved', 'filed', 'pending', 'paid', 'missed', 'not_eligible', 'ignored');

-- CreateTable
CREATE TABLE "Settlement" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "defendantCompany" TEXT NOT NULL,
    "brands" TEXT[],
    "category" TEXT NOT NULL,
    "officialWebsiteUrl" TEXT,
    "claimFormUrl" TEXT,
    "administrator" TEXT,
    "court" TEXT,
    "caseName" TEXT,
    "caseNumber" TEXT,
    "status" "SettlementStatus" NOT NULL DEFAULT 'unknown',
    "claimDeadline" TIMESTAMP(3),
    "exclusionDeadline" TIMESTAMP(3),
    "objectionDeadline" TIMESTAMP(3),
    "finalApprovalHearing" TIMESTAMP(3),
    "payoutEstimateMin" DECIMAL(65,30),
    "payoutEstimateMax" DECIMAL(65,30),
    "payoutNotes" TEXT,
    "proofRequired" "ProofRequired" NOT NULL DEFAULT 'unknown',
    "noProofAllowed" BOOLEAN NOT NULL DEFAULT false,
    "noProofLimit" TEXT,
    "eligibilitySummary" TEXT,
    "eligibilityFullText" TEXT,
    "claimPeriodStart" TIMESTAMP(3),
    "claimPeriodEnd" TIMESTAMP(3),
    "coveredLocations" TEXT[],
    "requiredDocuments" TEXT[],
    "paymentMethods" TEXT[],
    "sourceUrls" TEXT[],
    "sourceConfidenceScore" INTEGER NOT NULL DEFAULT 0,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "scamFlags" TEXT[],
    "lastVerifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Settlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyAlias" (
    "id" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    "parentCompany" TEXT,
    "brandNames" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompanyAlias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "privacySettings" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserEvidence" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceType" "EvidenceSourceType" NOT NULL,
    "merchant" TEXT,
    "brand" TEXT,
    "product" TEXT,
    "transactionDate" TIMESTAMP(3),
    "amount" DECIMAL(65,30),
    "evidenceType" TEXT,
    "fileRef" TEXT,
    "extractedText" TEXT,
    "confidenceScore" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EligibilityMatch" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "settlementId" TEXT NOT NULL,
    "matchScore" INTEGER NOT NULL DEFAULT 0,
    "matchReasons" JSONB,
    "missingRequirements" JSONB,
    "proofStatus" TEXT,
    "userStatus" "UserStatus" NOT NULL DEFAULT 'saved',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EligibilityMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reminder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "settlementId" TEXT NOT NULL,
    "reminderDate" TIMESTAMP(3) NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'in_app',
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SourceSnapshot" (
    "id" TEXT NOT NULL,
    "settlementId" TEXT,
    "url" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SourceSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Settlement_status_idx" ON "Settlement"("status");

-- CreateIndex
CREATE INDEX "Settlement_proofRequired_idx" ON "Settlement"("proofRequired");

-- CreateIndex
CREATE INDEX "Settlement_claimDeadline_idx" ON "Settlement"("claimDeadline");

-- CreateIndex
CREATE INDEX "Settlement_category_idx" ON "Settlement"("category");

-- CreateIndex
CREATE INDEX "CompanyAlias_alias_idx" ON "CompanyAlias"("alias");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "UserEvidence_userId_idx" ON "UserEvidence"("userId");

-- CreateIndex
CREATE INDEX "EligibilityMatch_userId_idx" ON "EligibilityMatch"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EligibilityMatch_userId_settlementId_key" ON "EligibilityMatch"("userId", "settlementId");

-- CreateIndex
CREATE INDEX "Reminder_userId_idx" ON "Reminder"("userId");

-- CreateIndex
CREATE INDEX "Reminder_reminderDate_idx" ON "Reminder"("reminderDate");

-- AddForeignKey
ALTER TABLE "UserEvidence" ADD CONSTRAINT "UserEvidence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EligibilityMatch" ADD CONSTRAINT "EligibilityMatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EligibilityMatch" ADD CONSTRAINT "EligibilityMatch_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceSnapshot" ADD CONSTRAINT "SourceSnapshot_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
