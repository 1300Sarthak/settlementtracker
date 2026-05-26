import { prisma } from "@/lib/db";
import { toView } from "@/lib/settlements";
import { findDuplicatePairs } from "@/lib/dedupe";
import { AdminRow } from "@/components/admin/AdminRow";
import { AdminExtractor } from "@/components/admin/AdminExtractor";
import { AdminImport } from "@/components/admin/AdminImport";

export const dynamic = "force-dynamic";

function missingFields(s: ReturnType<typeof toView>): string[] {
  const missing: string[] = [];
  if (!s.claimDeadline) missing.push("deadline");
  if (!s.claimFormUrl) missing.push("claim form");
  if (!s.eligibilitySummary) missing.push("eligibility");
  if (s.payoutEstimateMin == null && s.payoutEstimateMax == null) missing.push("payout");
  if (s.proofRequired === "unknown") missing.push("proof status");
  if (s.sourceUrls.length < 2) missing.push("2nd source");
  return missing;
}

export default async function AdminPage() {
  const rows = await prisma.settlement.findMany({ orderBy: { createdAt: "desc" } });
  const views = rows.map(toView);

  // Mark settlements involved in a likely-duplicate pair.
  const dupPairs = findDuplicatePairs(
    views.map((v) => ({ title: v.title, defendantCompany: v.defendantCompany, caseNumber: v.caseNumber }))
  );
  const dupIdx = new Set(dupPairs.flat());

  const published = views.filter((v) => v.isPublic).length;
  const verified = views.filter((v) => v.verificationStatus === "verified").length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Admin · Data quality</h1>
        <p className="text-sm text-muted-foreground">
          {views.length} settlements · {published} published · {verified} verified. Review imported
          and low-confidence settlements before publishing. Only publish data confirmed against an
          official source.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminImport />
        <AdminExtractor />
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card p-4">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
              <th className="pb-2 pr-4 font-medium">Settlement & sources</th>
              <th className="pb-2 pr-4 font-medium">Verified</th>
              <th className="pb-2 pr-4 font-medium">Conf.</th>
              <th className="pb-2 pr-4 font-medium">Data quality</th>
              <th className="pb-2 pr-4 font-medium">State</th>
              <th className="pb-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {views.map((s, i) => (
              <AdminRow
                key={s.id}
                s={{
                  id: s.id,
                  slug: s.slug,
                  title: s.title,
                  administrator: s.administrator,
                  sourceUrls: s.sourceUrls,
                  lastVerifiedAt: s.lastVerifiedAt,
                  sourceConfidenceScore: s.sourceConfidenceScore ?? 0,
                  verificationStatus: s.verificationStatus,
                  isPublic: s.isPublic,
                  isTestData: s.isTestData,
                  scamFlags: s.scamFlags,
                  missingFields: missingFields(s),
                  duplicate: dupIdx.has(i),
                }}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
