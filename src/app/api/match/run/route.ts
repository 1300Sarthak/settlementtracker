import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/user";
import { querySettlements } from "@/lib/settlements";
import { matchEvidenceToSettlements } from "@/lib/matching";
import type { EvidenceLike, CompanyAliasLike } from "@/lib/types";

export const dynamic = "force-dynamic";

// POST /api/match/run — match the current user's stored evidence against open
// settlements. Returns ranked matches. Does NOT auto-save to the tracker — the
// user explicitly saves matches they want (Phase 1 §4 action buttons).
export async function POST() {
  const user = await getCurrentUser();

  const [evidenceRows, settlements, aliasRows] = await Promise.all([
    prisma.userEvidence.findMany({ where: { userId: user.id } }),
    querySettlements({ openOnly: true }),
    prisma.companyAlias.findMany(),
  ]);

  if (evidenceRows.length === 0) {
    return NextResponse.json({ matches: [], message: "Add purchases or import a CSV first." });
  }

  const evidence: EvidenceLike[] = evidenceRows.map((e) => ({
    merchant: e.merchant,
    brand: e.brand,
    product: e.product,
    transactionDate: e.transactionDate,
    amount: e.amount ? Number(e.amount.toString()) : null,
    evidenceType: e.evidenceType,
  }));

  const aliases: CompanyAliasLike[] = aliasRows.map((a) => ({
    companyName: a.companyName,
    alias: a.alias,
    parentCompany: a.parentCompany,
    brandNames: a.brandNames,
  }));

  const results = matchEvidenceToSettlements(evidence, settlements, aliases);

  return NextResponse.json({
    matches: results.map((m) => ({
      settlementId: m.settlementId,
      slug: m.settlement.slug ?? "",
      title: m.settlement.title,
      defendant: m.settlement.defendantCompany,
      category: m.settlement.category,
      deadline: m.settlement.claimDeadline ?? null,
      score: m.eligibility.score,
      label: m.eligibility.label,
      proofStatus: m.eligibility.proofStatus,
      noProofAllowed: m.eligibility.noProofAllowed,
      matchReasons: m.matchReasons,
      matchedEvidence: m.matchedEvidence.map((e) => ({
        merchant: e.merchant,
        product: e.product,
        transactionDate: e.transactionDate ?? null,
      })),
    })),
  });
}
