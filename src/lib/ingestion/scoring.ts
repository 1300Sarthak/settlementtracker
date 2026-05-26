import type { ExtractionResultV2 } from "@/lib/schemas";

/**
 * Data-quality scoring (plan Phase 16). Produces a 0-100 source-confidence score
 * and a band that gates publishing. Auto-publish is disabled regardless — a high
 * score only makes a listing a "verified candidate" for human review.
 */

export interface ScoreContext {
  isOfficial: boolean;
  recognizedAdmin: boolean;
  claimLinkOk?: boolean | null;
  /** age of the source content in days, if known */
  contentAgeDays?: number | null;
}

export type ScoreBand = "verified_candidate" | "needs_review" | "do_not_publish";

export interface ScoreResult {
  score: number;
  band: ScoreBand;
  breakdown: Record<string, number>;
}

const hasEvidence = (d: ExtractionResultV2, k: "deadline" | "proof_required" | "payout") =>
  (d.source_evidence?.[k] ?? "").toString().trim().length > 0;

export function scoreListing(d: ExtractionResultV2, ctx: ScoreContext): ScoreResult {
  const b: Record<string, number> = {};

  // Positives.
  if (ctx.isOfficial && d.official_website_url) b["official website"] = 30;
  if (ctx.claimLinkOk === true) b["working claim form"] = 20;
  if (d.long_form_notice_url) b["long-form notice"] = 15;
  if (ctx.recognizedAdmin) b["recognized administrator"] = 10;
  if (hasEvidence(d, "deadline")) b["deadline evidence"] = 10;
  if (hasEvidence(d, "proof_required")) b["proof evidence"] = 10;
  if (hasEvidence(d, "payout") || (d.payout_estimate_min == null && d.payout_estimate_max == null))
    b["payout evidence or unknown"] = 5;

  // Penalties.
  if (!ctx.isOfficial) b["secondary source only"] = -50;
  if (ctx.claimLinkOk === false) b["broken claim link"] = -30;
  if (d.status === "open" && !d.claim_deadline) b["missing deadline (open)"] = -25;
  if (!hasEvidence(d, "proof_required")) b["missing proof evidence"] = -15;
  if (d.status === "open" && (ctx.contentAgeDays ?? 0) > 30) b["stale content (open)"] = -10;
  if ((d.uncertainties?.length ?? 0) > 2 || (d.confidence_score ?? 0) < 50)
    b["high uncertainty"] = -20;

  const score = Math.max(0, Math.min(100, Object.values(b).reduce((a, n) => a + n, 0)));
  const band: ScoreBand = score >= 85 ? "verified_candidate" : score >= 65 ? "needs_review" : "do_not_publish";
  return { score, band, breakdown: b };
}
