import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { z } from "zod";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  published: z.boolean().optional(),
  verified: z.boolean().optional(),
});

// PATCH /api/admin/settlements/[id] — flip published/verified flags after human review.
// Verifying stamps lastVerifiedAt with the review time.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const data: { published?: boolean; verified?: boolean; lastVerifiedAt?: Date } = {};
  if (parsed.data.published !== undefined) data.published = parsed.data.published;
  if (parsed.data.verified !== undefined) {
    data.verified = parsed.data.verified;
    if (parsed.data.verified) data.lastVerifiedAt = new Date();
  }

  const updated = await prisma.settlement.update({ where: { id }, data });
  return NextResponse.json({ id: updated.id, published: updated.published, verified: updated.verified });
}
