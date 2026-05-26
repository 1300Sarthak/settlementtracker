import type { ExtractionResultV2 } from "@/lib/schemas";
import type { VerificationStatus } from "@/lib/types";
import { validateExtraction, type ValidationContext, type ValidationReport } from "@/lib/ingestion/validation";
import { scoreListing, type ScoreContext, type ScoreResult } from "@/lib/ingestion/scoring";
import { scanSettlement } from "@/lib/antiScam";

/**
 * Verification (plan Phase 4 §6 / Phase 6). Cross-checks the extraction against its
 * source evidence + link/official-source signals, then assigns a verificationStatus.
 * It NEVER sets isPublic — that is an explicit admin publish action. Auto-publish is
 * disabled; the best this produces is a "verified" candidate awaiting review.
 */

export interface VerificationContext extends ValidationContext, ScoreContext {}

export interface VerificationResult {
  verificationStatus: VerificationStatus;
  sourceConfidenceScore: number;
  validation: ValidationReport;
  score: ScoreResult;
  scamFlags: string[];
  notes: string;
}

export function verifyExtraction(d: ExtractionResultV2, ctx: VerificationContext): VerificationResult {
  const validation = validateExtraction(d, ctx);
  const score = scoreListing(d, ctx);

  const scamFlags = scanSettlement({
    officialWebsiteUrl: d.official_website_url,
    claimFormUrl: d.claim_form_url,
    sourceUrls: [d.official_website_url, d.claim_form_url, d.long_form_notice_url].filter(Boolean) as string[],
    eligibilitySummary: d.eligibility_summary,
    eligibilityFullText: d.eligibility_full_text,
    verificationStatus: "needs_review",
    sourceConfidenceScore: score.score,
    administrator: d.administrator,
  });

  const scammy = scamFlags.includes("possible_scam") || scamFlags.includes("do_not_use");

  let verificationStatus: VerificationStatus;
  let notes: string;
  if (scammy) {
    verificationStatus = "rejected";
    notes = "Auto-flagged as possible scam (upfront payment or sensitive-info request).";
  } else if (!ctx.isOfficial) {
    verificationStatus = "secondary_only";
    notes = "No official source confirmed; discovered via a secondary source only.";
  } else if (validation.passed && score.band === "verified_candidate") {
    // Verified CANDIDATE: marked verified, but still requires explicit admin publish.
    verificationStatus = "verified";
    notes = "Passed validation with high source confidence. Awaiting admin publish.";
  } else {
    verificationStatus = "needs_review";
    notes = validation.errors.length
      ? `Needs review: ${validation.errors.join("; ")}`
      : `Needs review: source confidence ${score.score}/100.`;
  }

  return { verificationStatus, sourceConfidenceScore: score.score, validation, score, scamFlags, notes };
}
