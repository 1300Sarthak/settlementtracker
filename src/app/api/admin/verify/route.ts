import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { computeReminderDate } from "@/lib/reminders";

export const dynamic = "force-dynamic";

// POST /api/admin/verify  body: { id }
// Marks a settlement verified against an official source (human attestation),
// stamps lastVerifiedAt, and schedules the next re-verification. Does NOT publish.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const id = body?.id as string | undefined;
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const settlement = await prisma.settlement.findUnique({ where: { id } });
  if (!settlement) return NextResponse.json({ error: "not found" }, { status: 404 });

  const now = new Date();
  // Re-verify open listings sooner when the deadline is near.
  const next = computeReminderDate(settlement.claimDeadline, 14) ?? new Date(now.getTime() + 7 * 86400000);

  const updated = await prisma.settlement.update({
    where: { id },
    data: {
      verificationStatus: "verified",
      lastVerifiedAt: now,
      nextReverifyAt: next > now ? next : new Date(now.getTime() + 7 * 86400000),
    },
  });
  await prisma.adminReview.create({ data: { settlementId: id, decision: "edit", notes: "marked verified" } });
  return NextResponse.json({ id: updated.id, verificationStatus: updated.verificationStatus });
}
