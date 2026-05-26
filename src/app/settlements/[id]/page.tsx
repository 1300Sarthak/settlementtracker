import { notFound } from "next/navigation";
import { getSettlement } from "@/lib/settlements";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DeadlineBadge,
  ProofBadge,
  PayoutBadge,
  VerifiedSourceLabel,
  ConfidenceBadge,
  ScamFlags,
} from "@/components/badges";
import { SettlementActions } from "@/components/SettlementActions";
import { EligibilityWizard } from "@/components/EligibilityWizard";
import { FilingChecklist } from "@/components/FilingChecklist";
import { LegalDisclaimer, SafetyWarnings } from "@/components/Disclaimer";
import { formatDate } from "@/lib/utils";
import { ExternalLink } from "lucide-react";

export const dynamic = "force-dynamic";

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground/90">{value || "—"}</dd>
    </div>
  );
}

function Link2({ href }: { href: string | null }) {
  if (!href) return <span>—</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 break-all text-primary hover:underline"
    >
      {href} <ExternalLink className="h-3 w-3 shrink-0" />
    </a>
  );
}

export default async function SettlementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const s = await getSettlement(id);
  if (!s) notFound();

  const dateRange =
    s.claimPeriodStart || s.claimPeriodEnd
      ? `${formatDate(s.claimPeriodStart)} – ${formatDate(s.claimPeriodEnd)}`
      : "—";

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">{s.title}</h1>
        <p className="text-muted-foreground">
          {s.defendantCompany} · {s.category}
          {s.brands.length > 0 && <> · Brands: {s.brands.join(", ")}</>}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <DeadlineBadge deadline={s.claimDeadline} />
          <ProofBadge proofRequired={s.proofRequired} />
          <PayoutBadge min={s.payoutEstimateMin} max={s.payoutEstimateMax} />
          <VerifiedSourceLabel verified={s.verified} />
          <ConfidenceBadge score={s.sourceConfidenceScore} />
        </div>
      </div>

      <ScamFlags flags={s.scamFlags} />
      <LegalDisclaimer />

      <SettlementActions settlementId={s.id} hasDeadline={!!s.claimDeadline} />

      {/* Summary */}
      {s.eligibilitySummary && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground/90">{s.eligibilitySummary}</p>
          </CardContent>
        </Card>
      )}

      {/* Key facts + deadlines */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Official links & case</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3">
              <Fact label="Official settlement website" value={<Link2 href={s.officialWebsiteUrl} />} />
              <Fact label="Official claim form" value={<Link2 href={s.claimFormUrl} />} />
              <Fact label="Administrator" value={s.administrator} />
              <Fact label="Court" value={s.court} />
              <Fact label="Case name" value={s.caseName} />
              <Fact label="Case number" value={s.caseNumber} />
              <Fact label="Status" value={<span className="capitalize">{s.status}</span>} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dates & eligibility</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3">
              <Fact label="Claim deadline" value={formatDate(s.claimDeadline)} />
              <Fact label="Exclusion (opt-out) deadline" value={formatDate(s.exclusionDeadline)} />
              <Fact label="Objection deadline" value={formatDate(s.objectionDeadline)} />
              <Fact label="Final approval hearing" value={formatDate(s.finalApprovalHearing)} />
              <Fact label="Covered purchase/date range" value={dateRange} />
              <Fact label="Covered locations" value={s.coveredLocations.join(", ")} />
              <Fact
                label="Proof required"
                value={
                  <>
                    <span className="capitalize">{s.proofRequired}</span>
                    {s.noProofLimit && <> · No-proof limit: {s.noProofLimit}</>}
                  </>
                }
              />
            </dl>
          </CardContent>
        </Card>
      </div>

      {/* Payout + documents */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Estimated payout</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <PayoutBadge min={s.payoutEstimateMin} max={s.payoutEstimateMax} />
            {s.payoutNotes && <p className="text-sm text-muted-foreground">{s.payoutNotes}</p>}
            {s.paymentMethods.length > 0 && (
              <p className="text-sm">
                <span className="text-muted-foreground">Payment options: </span>
                {s.paymentMethods.join(", ")}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Estimates are not guaranteed; actual payouts depend on the number of valid claims.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Documents needed</CardTitle>
          </CardHeader>
          <CardContent>
            {s.requiredDocuments.length > 0 ? (
              <ul className="list-inside list-disc text-sm text-foreground/90">
                {s.requiredDocuments.map((doc) => (
                  <li key={doc}>{doc}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {s.proofRequired === "no"
                  ? "No documents required by the official source."
                  : "No specific documents listed — check the official source."}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Filing guide */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Step-by-step filing guide</CardTitle>
        </CardHeader>
        <CardContent>
          <FilingChecklist s={s} />
        </CardContent>
      </Card>

      <SafetyWarnings />

      {/* Eligibility wizard */}
      <div id="eligibility" className="scroll-mt-20">
        <h2 className="mb-3 text-xl font-bold">Am I eligible?</h2>
        <EligibilityWizard settlementId={s.id} claimFormUrl={s.claimFormUrl} />
      </div>

      {/* Sources */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sources</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <ul className="space-y-1">
            {s.sourceUrls.map((u) => (
              <li key={u}>
                <Link2 href={u} />
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Last checked {formatDate(s.lastVerifiedAt)} · Source confidence{" "}
            {s.sourceConfidenceScore ?? 0}/100
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
