import { Badge } from "@/components/ui/badge";
import { formatUsd } from "@/lib/utils";
import { daysUntil } from "@/lib/dates";
import { listingLabel } from "@/lib/ingestion/integrity";
import type { ProofRequired, SettlementStatus, VerificationStatus } from "@/lib/types";
import { ShieldCheck, ShieldAlert, CalendarClock, BadgeCheck, AlertTriangle } from "lucide-react";

export function DeadlineBadge({ deadline }: { deadline: string | null }) {
  const days = daysUntil(deadline);
  if (deadline === null || days === null)
    return <Badge tone="neutral">No deadline set</Badge>;
  if (days < 0) return <Badge tone="neutral">Claim closed</Badge>;
  const tone = days <= 7 ? "danger" : days <= 30 ? "warning" : "info";
  const label = days === 0 ? "Due today" : days === 1 ? "1 day left" : `${days} days left`;
  return (
    <Badge tone={tone}>
      <CalendarClock className="h-3 w-3" /> {label}
    </Badge>
  );
}

const PROOF_META: Record<ProofRequired, { label: string; tone: "success" | "info" | "warning" | "neutral" }> = {
  no: { label: "No proof required", tone: "success" },
  optional: { label: "Proof optional", tone: "info" },
  yes: { label: "Proof required", tone: "warning" },
  unknown: { label: "Proof: unknown", tone: "neutral" },
};

export function ProofBadge({ proofRequired }: { proofRequired: ProofRequired }) {
  const meta = PROOF_META[proofRequired];
  const Icon = proofRequired === "yes" ? ShieldAlert : ShieldCheck;
  return (
    <Badge tone={meta.tone}>
      <Icon className="h-3 w-3" /> {meta.label}
    </Badge>
  );
}

export function PayoutBadge({
  min,
  max,
}: {
  min: number | string | null | undefined;
  max: number | string | null | undefined;
}) {
  const lo = formatUsd(min);
  const hi = formatUsd(max);
  let label: string;
  if (!lo && !hi) label = "Payout varies";
  else if (hi && !lo) label = `Up to ${hi}`;
  else if (lo && !hi) label = `From ${lo}`;
  else if (lo === hi) label = lo!;
  else label = `${lo}–${hi}`;
  return <Badge tone="neutral">{label}</Badge>;
}

export function ConfidenceBadge({ score }: { score: number | undefined }) {
  const s = score ?? 0;
  const tone = s >= 80 ? "success" : s >= 50 ? "info" : "warning";
  return <Badge tone={tone}>Confidence {s}/100</Badge>;
}

/** Verification/lifecycle label driven by the integrity rules (verified / needs
 *  review / secondary source only / expired / test data). */
export function VerificationBadge({
  verificationStatus,
  status,
  claimDeadline,
  isTestData,
}: {
  verificationStatus: VerificationStatus;
  status: SettlementStatus;
  claimDeadline: string | null;
  isTestData: boolean;
}) {
  const meta = listingLabel({ verificationStatus, status, claimDeadline, isTestData });
  const Icon = meta.label === "verified_official_source" ? BadgeCheck : AlertTriangle;
  return (
    <Badge tone={meta.tone}>
      <Icon className="h-3 w-3" /> {meta.text}
    </Badge>
  );
}

const SCAM_TONE: Record<string, "danger" | "warning"> = {
  possible_scam: "danger",
  do_not_use: "danger",
};

export function ScamFlags({ flags }: { flags: string[] }) {
  const serious = flags.filter((f) => f === "possible_scam" || f === "do_not_use");
  if (serious.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {serious.map((f) => (
        <Badge key={f} tone={SCAM_TONE[f] ?? "warning"}>
          <AlertTriangle className="h-3 w-3" /> {f.replace(/_/g, " ")}
        </Badge>
      ))}
    </div>
  );
}
