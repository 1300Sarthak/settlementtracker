import type { SettlementLike, VerificationStatus } from "@/lib/types";
import { isOpen, normalizeDate } from "@/lib/dates";

/**
 * ============================================================================
 * DATA-INTEGRITY RULES (plan Phase 1 / 14 / 19) — the single source of truth for
 * "can this listing be shown to the public?".
 * ============================================================================
 * A listing is PUBLIC only if ALL of these hold:
 *   - verificationStatus === "verified"
 *   - isPublic === true
 *   - isTestData === false
 *   - has an official website URL
 *   - has a lastVerifiedAt timestamp
 *   - if status is "open": has a claim deadline AND a claim form URL
 *     (an open claim with no way to file / no deadline is not publishable)
 *
 * This is enforced at publish time (publishService) AND re-asserted in the public
 * settlement query, so a row can never leak into public lists by accident.
 * ============================================================================
 */

export interface PublicEligibility {
  ok: boolean;
  reasons: string[]; // why it is NOT public (empty when ok)
}

/** Fields the integrity check needs (superset is fine). */
export type IntegrityInput = Pick<
  SettlementLike,
  | "status"
  | "claimDeadline"
  | "claimFormUrl"
  | "officialWebsiteUrl"
  | "verificationStatus"
  | "isPublic"
  | "isTestData"
  | "lastVerifiedAt"
>;

export function checkPublicEligibility(s: IntegrityInput): PublicEligibility {
  const reasons: string[] = [];
  if (s.verificationStatus !== "verified") reasons.push("not verified");
  if (!s.isPublic) reasons.push("not marked public");
  if (s.isTestData) reasons.push("test data");
  if (!s.officialWebsiteUrl) reasons.push("missing official source URL");
  if (!s.lastVerifiedAt) reasons.push("missing last-verified timestamp");
  if (s.status === "open") {
    if (!s.claimDeadline) reasons.push("open claim with no deadline");
    if (!s.claimFormUrl) reasons.push("open claim with no claim form URL");
  }
  return { ok: reasons.length === 0, reasons };
}

/** Convenience boolean for query/UI guards. */
export function isPubliclyVisible(s: IntegrityInput): boolean {
  return checkPublicEligibility(s).ok;
}

// ---- Listing labels (plan Phase 1) ---------------------------------------

export type ListingLabel =
  | "verified_official_source"
  | "needs_review"
  | "secondary_source_only"
  | "expired"
  | "test_data";

export interface ListingLabelMeta {
  label: ListingLabel;
  text: string;
  tone: "success" | "warning" | "info" | "neutral" | "danger";
}

const LABEL_TEXT: Record<ListingLabel, Omit<ListingLabelMeta, "label">> = {
  verified_official_source: { text: "Verified official source", tone: "success" },
  needs_review: { text: "Needs review", tone: "warning" },
  secondary_source_only: { text: "Secondary source only", tone: "warning" },
  expired: { text: "Expired", tone: "neutral" },
  test_data: { text: "Test data", tone: "info" },
};

/**
 * Derive the public-facing label from verification status + deadline state.
 * Expired (deadline passed) takes precedence over a stale "verified" badge.
 */
export function listingLabel(
  s: Pick<SettlementLike, "verificationStatus" | "status" | "claimDeadline" | "isTestData">,
  now: Date = new Date()
): ListingLabelMeta {
  let label: ListingLabel;
  if (s.isTestData || s.verificationStatus === "test_data") label = "test_data";
  else if (!isOpen({ ...(s as SettlementLike), claimDeadline: s.claimDeadline }, now) && deadlinePassed(s.claimDeadline, now))
    label = "expired";
  else if (s.verificationStatus === "verified") label = "verified_official_source";
  else if (s.verificationStatus === "secondary_only") label = "secondary_source_only";
  else label = "needs_review";
  return { label, ...LABEL_TEXT[label] };
}

function deadlinePassed(deadline: SettlementLike["claimDeadline"], now: Date): boolean {
  const d = normalizeDate(deadline);
  return d !== null && d.getTime() < now.getTime();
}
