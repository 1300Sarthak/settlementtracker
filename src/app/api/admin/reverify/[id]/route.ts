import { NextResponse } from "next/server";
import { reverifySettlement } from "@/lib/ingestion/reverify";

export const dynamic = "force-dynamic";

// POST /api/admin/reverify/[id] — re-check links, deadline, and official-source
// content for one listing; flips to needs_review if anything looks off.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await reverifySettlement(id);
  if (!result) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(result);
}
