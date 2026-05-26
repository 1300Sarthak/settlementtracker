import { NextResponse } from "next/server";
import { getSettlement } from "@/lib/settlements";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const settlement = await getSettlement(id);
  if (!settlement) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ settlement });
}
