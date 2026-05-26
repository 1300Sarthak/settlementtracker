import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// POST /api/admin/reject/[id]  body: { reason }
// Rejects a listing and removes it from public view, recording the reason.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const reason = (body?.reason as string | undefined) ?? "rejected by admin";

  const settlement = await prisma.settlement.findUnique({ where: { id } });
  if (!settlement) return NextResponse.json({ error: "not found" }, { status: 404 });

  await prisma.settlement.update({
    where: { id },
    data: { verificationStatus: "rejected", isPublic: false, rejectionReason: reason },
  });
  await prisma.adminReview.create({ data: { settlementId: id, decision: "reject", notes: reason } });
  return NextResponse.json({ id, verificationStatus: "rejected" });
}
