import type { SettlementLike } from "@/lib/types";
import { normalizeDate } from "@/lib/dates";

/**
 * Eligibility scoring (plan Phase 6). Produces a 0-100 score, a label, and
 * human-readable reasons. Two adapters feed it: the eligibility wizard
 * (`evaluateWizard`) and the personal-match engine (lib/matching.ts).
 *
 * IMPORTANT (Phase 7): we NEVER tell a user they "should file." The strongest
 * wording we emit is "you may be eligible," and only when the match is strong AND
 * the user has certified the information is true. We always show *why*.
 */

export type EligibilityLabel = "strong" | "likely" | "possible" | "weak" | "not_eligible";

/** Low-level signals — derived from either wizard answers or matched evidence. */
export interface EligibilitySignals {
  companyMatch: boolean; // user used/bought from the defendant company
  productMatch: boolean; // user used the specific covered product/service
  transactionInPeriod: boolean | null; // null => date unknown
  locationMatch: boolean | null; // null => location unknown / not restricted
  proofAvailable: boolean; // user has proof (only matters when proof is required)
  certifiedTruthful: boolean; // user attested the info is true
  excluded?: boolean; // user is in an excluded group
}

export interface EligibilityResult {
  score: number;
  label: EligibilityLabel;
  reasons: string[];
  missing: string[];
  proofNeeded: boolean; // settlement strictly requires proof
  noProofAllowed: boolean; // a no-proof filing path exists
  proofStatus: "sufficient" | "insufficient" | "not_required" | "unknown";
  /** User-facing, deliberately cautious sentence. Never says "you should file". */
  recommendation: string;
}

// Point weights — must sum to 100.
const POINTS = {
  company: 25,
  product: 20,
  dateInPeriod: 25,
  location: 10,
  proof: 15,
  certified: 5,
} as const;

export function labelFor(score: number): EligibilityLabel {
  if (score >= 85) return "strong";
  if (score >= 65) return "likely";
  if (score >= 40) return "possible";
  return "weak";
}

export function scoreEligibility(
  signals: EligibilitySignals,
  settlement: Pick<SettlementLike, "proofRequired" | "noProofAllowed" | "coveredLocations">
): EligibilityResult {
  const reasons: string[] = [];
  const missing: string[] = [];
  let score = 0;

  const proofNeeded = settlement.proofRequired === "yes";
  const noProofAllowed =
    settlement.noProofAllowed === true ||
    settlement.proofRequired === "no" ||
    settlement.proofRequired === "optional";

  // Hard exclusion overrides scoring entirely.
  if (signals.excluded) {
    return {
      score: 0,
      label: "not_eligible",
      reasons: ["You indicated you are part of a group excluded from this settlement."],
      missing: ["You must not be in an excluded group to file."],
      proofNeeded,
      noProofAllowed,
      proofStatus: proofNeeded ? "insufficient" : "not_required",
      recommendation:
        "Based on your answers you do not appear eligible, because you are in an excluded group. Do not file this claim.",
    };
  }

  if (signals.companyMatch) {
    score += POINTS.company;
    reasons.push("You indicated you used or purchased from the company in this settlement.");
  } else {
    missing.push("A purchase or use of the covered company/brand.");
  }

  if (signals.productMatch) {
    score += POINTS.product;
    reasons.push("Your purchase/use matches the covered product or service.");
  } else {
    missing.push("Use of the specific covered product or service.");
  }

  if (signals.transactionInPeriod === true) {
    score += POINTS.dateInPeriod;
    reasons.push("Your purchase date falls inside the covered claim period.");
  } else if (signals.transactionInPeriod === false) {
    missing.push("A purchase dated inside the covered claim period.");
  } else {
    missing.push("Confirmation that your purchase date is inside the claim period.");
  }

  const locationRestricted =
    settlement.coveredLocations.length > 0 &&
    !settlement.coveredLocations.some((l) => /nationwide|all states|united states|usa/i.test(l));
  if (!locationRestricted) {
    score += POINTS.location;
    reasons.push("This settlement is not limited to specific states.");
  } else if (signals.locationMatch === true) {
    score += POINTS.location;
    reasons.push("Your state is within the covered locations.");
  } else if (signals.locationMatch === false) {
    missing.push("Residence in a covered state during the claim period.");
  } else {
    missing.push("Confirmation that your state is covered.");
  }

  // Proof points: granted when proof isn't required, or when it is and the user has it.
  let proofStatus: EligibilityResult["proofStatus"];
  if (!proofNeeded) {
    score += POINTS.proof;
    proofStatus = "not_required";
    if (noProofAllowed) reasons.push("The official source allows filing without proof of purchase.");
  } else if (signals.proofAvailable) {
    score += POINTS.proof;
    proofStatus = "sufficient";
    reasons.push("You have proof of purchase, which this settlement requires.");
  } else {
    proofStatus = "insufficient";
    missing.push("Proof of purchase, which this settlement requires.");
  }

  if (signals.certifiedTruthful) {
    score += POINTS.certified;
    reasons.push("You certified that the information you provided is true.");
  } else {
    missing.push("Your certification that the information is true.");
  }

  const label = labelFor(score);
  return {
    score,
    label,
    reasons,
    missing,
    proofNeeded,
    noProofAllowed,
    proofStatus,
    recommendation: recommendationFor(label, signals.certifiedTruthful, noProofAllowed),
  };
}

/** Cautious, never-"should-file" wording. */
function recommendationFor(
  label: EligibilityLabel,
  certified: boolean,
  noProofAllowed: boolean
): string {
  const proofNote = noProofAllowed
    ? " The official source indicates proof of purchase is not required to file."
    : "";
  switch (label) {
    case "strong":
      return certified
        ? `You may be eligible and meet the key criteria. If everything you entered is true, you can review and file on the official claim site.${proofNote}`
        : `You may be eligible. Before filing, confirm the details are true and complete the certification.${proofNote}`;
    case "likely":
      return `You may be eligible, but some criteria are unconfirmed. Review the requirements below before filing.${proofNote}`;
    case "possible":
      return `You may be partially eligible. Several requirements are unmet or unconfirmed — check them before considering a claim.${proofNote}`;
    case "not_eligible":
      return "Based on your answers you do not appear eligible. Do not file this claim.";
    default:
      return "Based on your answers you likely do not qualify. Only file a claim you honestly meet the requirements for.";
  }
}

// ---- Wizard adapter -------------------------------------------------------

export interface WizardAnswers {
  usedProductOrService: boolean;
  approxPurchaseDate?: string | null; // ISO or human date
  stateOfResidence?: string | null;
  hasProof: boolean;
  proofTypes?: string[];
  noticeId?: string | null;
  alreadyFiled?: boolean;
  inExcludedGroup?: boolean;
  certifyTruthful: boolean;
}

/** Map wizard answers to signals + score against a settlement. */
export function evaluateWizard(answers: WizardAnswers, settlement: SettlementLike): EligibilityResult {
  const txDate = normalizeDate(answers.approxPurchaseDate);
  const start = normalizeDate(settlement.claimPeriodStart);
  const end = normalizeDate(settlement.claimPeriodEnd);

  let transactionInPeriod: boolean | null = null;
  if (txDate && (start || end)) {
    const afterStart = !start || txDate >= start;
    const beforeEnd = !end || txDate <= end;
    transactionInPeriod = afterStart && beforeEnd;
  }

  let locationMatch: boolean | null = null;
  if (answers.stateOfResidence && settlement.coveredLocations.length > 0) {
    locationMatch = settlement.coveredLocations.some((l) =>
      new RegExp(`\\b${escapeRegex(answers.stateOfResidence!)}\\b`, "i").test(l) ||
      /nationwide|all states|united states|usa/i.test(l)
    );
  }

  const result = scoreEligibility(
    {
      companyMatch: answers.usedProductOrService,
      productMatch: answers.usedProductOrService,
      transactionInPeriod,
      locationMatch,
      proofAvailable: answers.hasProof,
      certifiedTruthful: answers.certifyTruthful,
      excluded: answers.inExcludedGroup === true,
    },
    settlement
  );

  if (answers.alreadyFiled) {
    result.reasons.unshift("You indicated you already filed — do not submit a duplicate claim.");
  }
  return result;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
