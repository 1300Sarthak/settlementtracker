import { NextResponse } from "next/server";
import { getSettlement } from "@/lib/settlements";
import { evaluateWizard } from "@/lib/eligibility";
import { wizardAnswersSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

// POST /api/eligibility/score — scores wizard answers against a settlement.
// Does NOT write to the database; saving is a separate, explicit action.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = wizardAnswersSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid answers", issues: parsed.error.issues }, { status: 400 });
  }
  const settlement = await getSettlement(parsed.data.settlementId);
  if (!settlement) return NextResponse.json({ error: "Settlement not found" }, { status: 404 });

  const result = evaluateWizard(parsed.data, settlement);
  return NextResponse.json({ result });
}
