import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { toView } from "@/lib/settlements";
import { isPubliclyVisible } from "@/lib/ingestion/integrity";

export const dynamic = "force-dynamic";

// GET /api/settlements/[slug]/sources — PUBLIC source metadata only (url, type,
// official flag, link status, last checked). Internal notes / raw HTML are not
// exposed here.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const row = await prisma.settlement.findUnique({ where: { slug }, include: { sources: true } });
  if (!row || !isPubliclyVisible(toView(row))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({
    sources: row.sources.map((s) => ({
      url: s.url,
      sourceType: s.sourceType,
      isOfficial: s.isOfficial,
      linkStatus: s.linkStatus,
      fetchedAt: s.fetchedAt?.toISOString() ?? null,
    })),
  });
}
