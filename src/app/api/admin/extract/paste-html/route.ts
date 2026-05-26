import { NextResponse } from "next/server";
import { ingestFromHtml } from "@/lib/ingestion/pipeline";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const schema = z.object({
  url: z.string().url(),
  html: z.string().min(1),
  settlementName: z.string().optional(),
});

// POST /api/admin/extract/paste-html  body: { url, html, settlementName? }
// The reliable MVP ingestion path: admin pastes an official page's HTML + its URL.
// Runs the same extract → validate → verify → persist pipeline as live fetch, but
// from pasted content. Creates a needs_review (or verified-candidate) listing — never
// public until an admin publishes.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a valid `url` and page `html`.", issues: parsed.error.issues }, { status: 400 });
  }
  const { url, html, settlementName } = parsed.data;
  const outcome = await ingestFromHtml(url, html, { settlementName, httpStatus: 200, finalUrl: url });
  if (!outcome.ok) {
    return NextResponse.json({ ok: false, errors: outcome.errors }, { status: 422 });
  }
  return NextResponse.json(outcome);
}
