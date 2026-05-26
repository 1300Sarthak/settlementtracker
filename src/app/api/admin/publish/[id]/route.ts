import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { toView } from "@/lib/settlements";
import { checkPublicEligibility } from "@/lib/ingestion/integrity";

export const dynamic = "force-dynamic";

// POST /api/admin/publish/[id]  body: { makePublic?: boolean = true }
// Publishing ENFORCES the data-integrity rules — a listing cannot be made public
// unless it is verified, has an official source + last-verified timestamp, and (if
// open) has a deadline + claim form. Records an AdminReview entry.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const makePublic = body?.makePublic !== false;

  const settlement = await prisma.settlement.findUnique({ where: { id } });
  if (!settlement) return NextResponse.json({ error: "not found" }, { status: 404 });

  if (!makePublic) {
    await prisma.settlement.update({ where: { id }, data: { isPublic: false } });
    await prisma.adminReview.create({ data: { settlementId: id, decision: "edit", notes: "unpublished" } });
    return NextResponse.json({ id, isPublic: false });
  }

  // Check eligibility against the POST-publish state (isPublic will become true),
  // so the gate validates everything except the flag this action sets.
  const eligibility = checkPublicEligibility({ ...toView(settlement), isPublic: true });
  if (!eligibility.ok) {
    return NextResponse.json(
      { error: `Cannot publish: ${eligibility.reasons.join(", ")}`, reasons: eligibility.reasons },
      { status: 400 }
    );
  }

  const updated = await prisma.settlement.update({
    where: { id },
    data: { isPublic: true, publishedAt: new Date() },
  });
  await prisma.adminReview.create({ data: { settlementId: id, decision: "publish", notes: "published to public listings" } });
  return NextResponse.json({ id: updated.id, isPublic: updated.isPublic });
}
