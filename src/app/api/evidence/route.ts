import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/user";
import { manualEvidenceSchema } from "@/lib/schemas";
import { redactSensitive } from "@/lib/redact";
import { normalizeDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  const evidence = await prisma.userEvidence.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({
    evidence: evidence.map((e) => ({
      id: e.id,
      merchant: e.merchant,
      brand: e.brand,
      product: e.product,
      transactionDate: e.transactionDate?.toISOString() ?? null,
      amount: e.amount ? Number(e.amount.toString()) : null,
      evidenceType: e.evidenceType,
      sourceType: e.sourceType,
    })),
  });
}

// POST /api/evidence — add a single manual evidence entry (redacted before storage).
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = manualEvidenceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body", issues: parsed.error.issues }, { status: 400 });
  }
  const user = await getCurrentUser();
  const d = parsed.data;
  const evidence = await prisma.userEvidence.create({
    data: {
      userId: user.id,
      sourceType: "manual",
      merchant: d.merchant ? redactSensitive(d.merchant) : null,
      brand: d.brand ?? null,
      product: d.product ? redactSensitive(d.product) : null,
      transactionDate: normalizeDate(d.transactionDate),
      amount: d.amount ?? null,
      evidenceType: d.evidenceType ?? "manual entry",
      confidenceScore: 100,
    },
  });
  return NextResponse.json({ id: evidence.id });
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  const user = await getCurrentUser();
  if (id) await prisma.userEvidence.deleteMany({ where: { id, userId: user.id } });
  else await prisma.userEvidence.deleteMany({ where: { userId: user.id } });
  return NextResponse.json({ ok: true });
}
