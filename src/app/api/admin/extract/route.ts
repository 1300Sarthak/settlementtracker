import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { extractRequestSchema } from "@/lib/schemas";
import { extractSettlement } from "@/lib/extraction";

export const dynamic = "force-dynamic";

// POST /api/admin/extract  body: { url, html }
// Runs the LLM extractor on pasted page HTML and returns parsed fields + confidence.
// Stores a SourceSnapshot for auditability. Does NOT create or publish a settlement.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = extractRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a valid `url` and page `html`.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { url, html } = parsed.data;

  // Audit snapshot of the raw input.
  await prisma.sourceSnapshot.create({
    data: { url, rawText: html.slice(0, 100000) },
  });

  const outcome = await extractSettlement(url, html);
  if (!outcome.ok) {
    return NextResponse.json(
      { ok: false, error: outcome.error, manualReview: true },
      { status: outcome.error?.includes("ANTHROPIC_API_KEY") ? 503 : 422 }
    );
  }

  return NextResponse.json({
    ok: true,
    confidence: outcome.confidence,
    manualReview: outcome.manualReview,
    data: outcome.data,
  });
}
