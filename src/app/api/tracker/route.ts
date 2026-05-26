import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/user";
import { trackerUpsertSchema } from "@/lib/schemas";
import { toView } from "@/lib/settlements";

export const dynamic = "force-dynamic";

// GET /api/tracker — current user's tracked claims (with settlement details).
export async function GET() {
  const user = await getCurrentUser();
  const matches = await prisma.eligibilityMatch.findMany({
    where: { userId: user.id },
    include: { settlement: true },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({
    matches: matches.map((m) => ({
      id: m.id,
      settlementId: m.settlementId,
      userStatus: m.userStatus,
      matchScore: m.matchScore,
      proofStatus: m.proofStatus,
      notes: m.notes,
      matchReasons: m.matchReasons,
      missingRequirements: m.missingRequirements,
      updatedAt: m.updatedAt.toISOString(),
      settlement: toView(m.settlement),
    })),
  });
}

// POST /api/tracker — save/update a tracked claim (upsert by user+settlement).
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = trackerUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body", issues: parsed.error.issues }, { status: 400 });
  }
  const user = await getCurrentUser();
  const { settlementId, userStatus, notes, matchScore, proofStatus } = parsed.data;

  const match = await prisma.eligibilityMatch.upsert({
    where: { userId_settlementId: { userId: user.id, settlementId } },
    update: {
      ...(userStatus ? { userStatus } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(matchScore !== undefined ? { matchScore } : {}),
      ...(proofStatus !== undefined ? { proofStatus } : {}),
    },
    create: {
      userId: user.id,
      settlementId,
      userStatus: userStatus ?? "saved",
      notes,
      matchScore: matchScore ?? 0,
      proofStatus,
    },
  });
  return NextResponse.json({ match: { id: match.id, userStatus: match.userStatus } });
}

// DELETE /api/tracker?settlementId=... — remove a tracked claim.
export async function DELETE(req: Request) {
  const url = new URL(req.url);
  const settlementId = url.searchParams.get("settlementId");
  if (!settlementId) return NextResponse.json({ error: "settlementId required" }, { status: 400 });
  const user = await getCurrentUser();
  await prisma.eligibilityMatch.deleteMany({ where: { userId: user.id, settlementId } });
  return NextResponse.json({ ok: true });
}
