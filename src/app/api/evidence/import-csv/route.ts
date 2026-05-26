import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/user";
import { parseCsv, csvRowsToEvidence } from "@/lib/csv";

export const dynamic = "force-dynamic";

// POST /api/evidence/import-csv  body: { csv: string }
// Parses an order/transaction CSV into redacted, structured evidence.
// Sensitive values are redacted in csvRowsToEvidence before anything is stored.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const csv = body?.csv;
  if (typeof csv !== "string" || !csv.trim()) {
    return NextResponse.json({ error: "Provide CSV text in the `csv` field." }, { status: 400 });
  }

  const { rows } = parseCsv(csv);
  const evidence = csvRowsToEvidence(rows);
  if (evidence.length === 0) {
    return NextResponse.json({ error: "No usable rows found in the CSV." }, { status: 400 });
  }

  const user = await getCurrentUser();
  await prisma.userEvidence.createMany({
    data: evidence.map((e) => ({
      userId: user.id,
      sourceType: "csv" as const,
      merchant: e.merchant ?? null,
      brand: e.brand ?? null,
      product: e.product ?? null,
      transactionDate: e.transactionDate ? new Date(e.transactionDate) : null,
      amount: e.amount != null ? Number(e.amount) : null,
      evidenceType: e.evidenceType ?? "order history",
      confidenceScore: 80,
    })),
  });

  return NextResponse.json({ imported: evidence.length });
}
