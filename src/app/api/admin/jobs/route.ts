import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// GET /api/admin/jobs — recent ingestion jobs for the admin dashboard.
export async function GET() {
  const jobs = await prisma.ingestionJob.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  return NextResponse.json({ jobs });
}
