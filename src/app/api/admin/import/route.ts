import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { importRequestSchema } from "@/lib/schemas";
import { scanSettlement } from "@/lib/antiScam";
import { normalizeDate } from "@/lib/dates";
import { makeSlug } from "@/lib/slug";

export const dynamic = "force-dynamic";

// POST /api/admin/import — bulk-create settlements from JSON.
// Imported rows are ALWAYS created unverified + unpublished; a human must review
// and publish them. This is the ingestion entry point for the MVP (Phase 4/9).
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = importRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid import payload", issues: parsed.error.issues }, { status: 400 });
  }

  let created = 0;
  for (const s of parsed.data.settlements) {
    const sourceUrls = s.sourceUrls ?? [];
    const scamFlags = scanSettlement({
      officialWebsiteUrl: s.officialWebsiteUrl ?? null,
      claimFormUrl: s.claimFormUrl ?? null,
      sourceUrls,
      eligibilitySummary: s.eligibilitySummary ?? null,
      eligibilityFullText: s.eligibilityFullText ?? null,
      verificationStatus: "needs_review",
      sourceConfidenceScore: s.sourceConfidenceScore ?? 0,
      administrator: s.administrator ?? null,
    });

    await prisma.settlement.create({
      data: {
        slug: makeSlug(s.title),
        title: s.title,
        defendantCompany: s.defendantCompany,
        category: s.category,
        brands: s.brands ?? [],
        officialWebsiteUrl: s.officialWebsiteUrl ?? null,
        claimFormUrl: s.claimFormUrl ?? null,
        administrator: s.administrator ?? null,
        court: s.court ?? null,
        caseName: s.caseName ?? null,
        caseNumber: s.caseNumber ?? null,
        status: s.status ?? "unknown",
        claimDeadline: normalizeDate(s.claimDeadline),
        exclusionDeadline: normalizeDate(s.exclusionDeadline),
        objectionDeadline: normalizeDate(s.objectionDeadline),
        finalApprovalHearing: normalizeDate(s.finalApprovalHearing),
        payoutEstimateMin: s.payoutEstimateMin ?? null,
        payoutEstimateMax: s.payoutEstimateMax ?? null,
        payoutNotes: s.payoutNotes ?? null,
        proofRequired: s.proofRequired ?? "unknown",
        noProofAllowed: s.noProofAllowed ?? false,
        noProofLimit: s.noProofLimit ?? null,
        eligibilitySummary: s.eligibilitySummary ?? null,
        eligibilityFullText: s.eligibilityFullText ?? null,
        claimPeriodStart: normalizeDate(s.claimPeriodStart),
        claimPeriodEnd: normalizeDate(s.claimPeriodEnd),
        coveredLocations: s.coveredLocations ?? [],
        requiredDocuments: s.requiredDocuments ?? [],
        paymentMethods: s.paymentMethods ?? [],
        sourceUrls,
        sourceConfidenceScore: s.sourceConfidenceScore ?? 0,
        scamFlags,
        verificationStatus: "needs_review",
        isPublic: false,
        isTestData: false,
      },
    });
    created++;
  }

  return NextResponse.json({ created });
}
