import { NextResponse } from "next/server";
import { runJobNow } from "@/lib/ingestion/jobs";
import { discoverySources } from "@/lib/ingestion/discovery";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// POST /api/admin/discover  body: { source?: string }  (omit/"all" for every source)
// Runs a discovery job: scrapes trusted listing pages for candidates and ingests
// those that already point at an official (e.g. government) source. Nothing is
// auto-published — candidates land as needs_review.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const source = (body?.source as string | undefined) ?? "all";
  const valid = ["all", ...discoverySources()];
  if (!valid.includes(source)) {
    return NextResponse.json({ error: `Unknown source. Use one of: ${valid.join(", ")}` }, { status: 400 });
  }
  const job = await runJobNow("discovery", { payload: { source } });
  return NextResponse.json({ job });
}

export async function GET() {
  return NextResponse.json({ sources: ["all", ...discoverySources()] });
}
