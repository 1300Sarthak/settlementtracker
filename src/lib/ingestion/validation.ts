import type { ExtractionResultV2 } from "@/lib/schemas";
import { normalizeDate, daysUntil } from "@/lib/dates";

/**
 * Deterministic validation (plan Phase 7), run AFTER extraction. Produces a report
 * the admin sees and the publish gate enforces. Validation FAILING blocks publish.
 */

export interface ValidationContext {
  isOfficial: boolean; // is there a confirmed official source?
  fetchOk: boolean; // did the source page fetch succeed?
  claimLinkOk?: boolean | null; // did the claim_form_url link check pass?
}

export interface ValidationReport {
  passed: boolean;
  errors: string[];
  warnings: string[];
  fieldConfidence: {
    deadline: number;
    proof_required: number;
    eligibility: number;
    payout: number;
    claim_form: number;
  };
}

const ev = (d: ExtractionResultV2, k: keyof NonNullable<ExtractionResultV2["source_evidence"]>) =>
  (d.source_evidence?.[k] ?? "").toString().trim().length > 0;

export function validateExtraction(d: ExtractionResultV2, ctx: ValidationContext): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const now = new Date();

  // --- errors (block publish) ---
  if (!d.title) errors.push("title is missing");
  if (!d.official_website_url && !d.claim_form_url) errors.push("no source URL");
  if (!ctx.isOfficial) errors.push("no official source (secondary source only)");
  if (!ctx.fetchOk) errors.push("source page fetch failed");

  const isOpen = d.status === "open";
  if (isOpen && !d.claim_deadline) errors.push("claim deadline missing for an open claim");
  if (isOpen && !d.claim_form_url) errors.push("claim form URL missing for an open claim");

  if (d.no_proof_allowed === true && d.proof_required === "yes")
    errors.push("no_proof_allowed is true but proof_required is yes");

  if ((d.payout_estimate_min != null || d.payout_estimate_max != null) && !ev(d, "payout"))
    errors.push("payout estimate present but no payout evidence quote");

  if (d.claim_deadline && !ev(d, "deadline")) errors.push("deadline present but no deadline evidence quote");

  if (ctx.claimLinkOk === false) errors.push("claim form URL is broken");

  // --- warnings (do not block) ---
  const days = daysUntil(d.claim_deadline, now);
  if (days !== null && days >= 0 && days <= 7) warnings.push("deadline is within 7 days");
  if (days !== null && days < 0 && isOpen) warnings.push("deadline has passed but status is open");
  if (d.payout_notes && d.payout_estimate_min == null && d.payout_estimate_max == null)
    warnings.push("payout estimate is vague");
  if (d.proof_required === "unknown") warnings.push("proof requirement is unclear");
  if (!d.eligibility_summary || d.eligibility_summary.length < 40) warnings.push("eligibility text is too short");
  if (!d.claim_period_start && !d.claim_period_end) warnings.push("claim period is missing");
  if (!d.covered_locations || d.covered_locations.length === 0) warnings.push("covered locations are missing");
  if ((d.confidence_score ?? 0) < 80) warnings.push("source confidence below 80");

  return {
    passed: errors.length === 0,
    errors,
    warnings,
    fieldConfidence: {
      deadline: fieldScore(!!normalizeDate(d.claim_deadline), ev(d, "deadline")),
      proof_required: fieldScore(d.proof_required !== "unknown", ev(d, "proof_required")),
      eligibility: fieldScore(!!d.eligibility_summary, ev(d, "eligibility")),
      payout: fieldScore(d.payout_estimate_max != null || !!d.payout_notes, ev(d, "payout")),
      claim_form: fieldScore(!!d.claim_form_url, ctx.claimLinkOk === true),
    },
  };
}

/** 0 (absent), 50 (value but no evidence), 100 (value + evidence). */
function fieldScore(hasValue: boolean, hasEvidence: boolean): number {
  if (hasValue && hasEvidence) return 100;
  if (hasValue) return 50;
  return 0;
}
