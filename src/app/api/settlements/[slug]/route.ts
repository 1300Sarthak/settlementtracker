import { NextResponse } from "next/server";
import { getSettlementBySlug } from "@/lib/settlements";
import { isPubliclyVisible } from "@/lib/ingestion/integrity";

export const dynamic = "force-dynamic";

// GET /api/settlements/[slug] — public settlement detail. Returns 404 for anything
// not publicly visible (unverified / non-public / test data), so internal rows
// never leak via the API.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = await getSettlementBySlug(slug);
  if (!s || !isPubliclyVisible(s)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ settlement: s });
}
