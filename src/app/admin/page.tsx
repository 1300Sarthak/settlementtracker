import Link from "next/link";
import { prisma } from "@/lib/db";
import { toView } from "@/lib/settlements";
import { findDuplicatePairs } from "@/lib/dedupe";
import { daysUntil } from "@/lib/dates";
import { AdminRow } from "@/components/admin/AdminRow";
import { AdminExtractor } from "@/components/admin/AdminExtractor";
import { AdminImport } from "@/components/admin/AdminImport";
import { AdminDiscover } from "@/components/admin/AdminDiscover";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-border bg-card p-3">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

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
  const now = new Date();

  const dupPairs = findDuplicatePairs(
    views.map((v) => ({ title: v.title, defendantCompany: v.defendantCompany, caseNumber: v.caseNumber }))
  );
  const dupIdx = new Set(dupPairs.flat());

  const publicCount = views.filter((v) => v.isPublic).length;
  const verified = views.filter((v) => v.verificationStatus === "verified").length;
  const needsReview = views.filter(
    (v) => v.verificationStatus === "needs_review" || v.verificationStatus === "secondary_only" || (v.verificationStatus === "verified" && !v.isPublic)
  ).length;

  // Dashboard signals (plan Phase 15).
  const deadlineSoon = views.filter((v) => {
    const d = daysUntil(v.claimDeadline, now);
    return v.isPublic && d !== null && d >= 0 && d <= 7;
  }).length;
  const expiredButOpen = views.filter((v) => {
    const d = daysUntil(v.claimDeadline, now);
    return v.status === "open" && d !== null && d < 0;
  }).length;
  const brokenLinks = views.filter((v) => v.scamFlags.includes("invalid_url") || v.scamFlags.includes("no_https")).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Admin · Data quality</h1>
          <p className="text-sm text-muted-foreground">
            Review imported and discovered settlements before publishing. Only publish data confirmed
            against an official source.
          </p>
        </div>
        <Link href="/admin/review" className={buttonVariants()}>
          Review queue ({needsReview})
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Total" value={views.length} />
        <Stat label="Public" value={publicCount} />
        <Stat label="Verified" value={verified} />
        <Stat label="Deadlines ≤ 7d" value={deadlineSoon} />
        <Stat label="Expired but open" value={expiredButOpen} />
        <Stat label="Link issues" value={brokenLinks} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <AdminDiscover />
        <AdminImport />
        <AdminExtractor />
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 text-lg font-semibold">All settlements</h2>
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
