import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { toView } from "@/lib/settlements";

export const dynamic = "force-dynamic";

// GET /api/admin/review-queue — listings awaiting review: needs_review or
// secondary_only, plus verified-but-unpublished. Includes sources for context.
export async function GET() {
  const rows = await prisma.settlement.findMany({
    where: {
      OR: [
        { verificationStatus: "needs_review" },
        { verificationStatus: "secondary_only" },
        { AND: [{ verificationStatus: "verified" }, { isPublic: false }] },
      ],
    },
    include: { sources: true },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({
    count: rows.length,
    items: rows.map((r) => ({
      ...toView(r),
      sources: r.sources.map((s) => ({
        url: s.url,
        sourceType: s.sourceType,
        isOfficial: s.isOfficial,
        linkStatus: s.linkStatus,
        evidence: s.evidenceJson,
      })),
    })),
  });
}
