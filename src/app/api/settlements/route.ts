import { NextRequest, NextResponse } from "next/server";
import { querySettlements, parseFilters } from "@/lib/settlements";

export const dynamic = "force-dynamic";

// GET /api/settlements?q=&open=1&proof=no&deadline=30&category=&location=&sort=
export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const filters = parseFilters(sp);
  const settlements = await querySettlements(filters);
  return NextResponse.json({ count: settlements.length, settlements });
}
