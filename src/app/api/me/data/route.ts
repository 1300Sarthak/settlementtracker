import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/user";

export const dynamic = "force-dynamic";

// DELETE /api/me/data — erase all of the current user's personal data (Phase 13).
// Removes evidence, tracked claims, and reminders. Settlement records are public
// reference data and are not affected.
export async function DELETE() {
  const user = await getCurrentUser();
  const [evidence, matches, reminders] = await prisma.$transaction([
    prisma.userEvidence.deleteMany({ where: { userId: user.id } }),
    prisma.eligibilityMatch.deleteMany({ where: { userId: user.id } }),
    prisma.reminder.deleteMany({ where: { userId: user.id } }),
  ]);
  return NextResponse.json({
    deleted: { evidence: evidence.count, matches: matches.count, reminders: reminders.count },
  });
}
