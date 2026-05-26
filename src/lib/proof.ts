import type { ProofRequired } from "@/lib/types";

/**
 * ============================================================================
 * LEGALLY SENSITIVE LOGIC — read before changing.
 * ============================================================================
 * This module decides, from the *text of an official settlement source*, whether
 * proof of purchase is required. The product's "no proof" surface depends on it.
 *
 * Guiding rule: "no proof required" means "the official claim form / notice states
 * that proof of purchase is NOT required." It does NOT mean "a claim a user can lie
 * on." We therefore err toward `unknown` whenever the source is ambiguous. We NEVER
 * infer "no proof" permissively, because doing so could encourage unsupported claims.
 *
 * These detectors are heuristics over source text and are meant to *assist* a human
 * reviewer in the admin flow — their output should be confirmed before a settlement
 * is marked `verified`. They are not a substitute for reading the official notice.
 * ============================================================================
 */

const NO_PROOF_PATTERNS: RegExp[] = [
  /no\s+proof\s+of\s+purchase\s+(is\s+)?(required|necessary|needed)/i,
  /proof\s+of\s+purchase\s+is\s+not\s+required/i,
  /without\s+(providing\s+)?proof\s+of\s+purchase/i,
  /no\s+receipt[s]?\s+(are\s+)?(required|necessary|needed)/i,
  /no\s+documentation\s+(is\s+)?required/i,
  /attestation\s+claim/i,
];

const PROOF_REQUIRED_PATTERNS: RegExp[] = [
  // Negative lookbehind so "NO proof of purchase is required" does not falsely match.
  /(?<!no\s)proof\s+of\s+purchase\s+is\s+required/i,
  /(must|you\s+must|claimants?\s+must)\s+(provide|submit|attach|upload)\s+(a\s+)?(receipt|proof|documentation)/i,
  /receipt[s]?\s+(are\s+)?required/i,
  /documentation\s+(is\s+)?required/i,
  /valid\s+proof\s+of\s+purchase/i,
];

// Signals that a no-proof path exists but is capped (=> proofRequired "optional").
const OPTIONAL_WITH_CAP_PATTERNS: RegExp[] = [
  /without\s+proof[^.]{0,80}?(up\s+to|limited\s+to|maximum|capped)/i,
  /(up\s+to|maximum\s+of)[^.]{0,40}?without\s+(a\s+)?(receipt|proof)/i,
  /no\s+proof[^.]{0,80}?(but|however)[^.]{0,80}?(with\s+proof|more|higher)/i,
];

/**
 * Detect whether proof is required from explicit source language.
 * Returns "unknown" unless the text clearly states the requirement.
 */
export function detectProofRequirement(text: string | null | undefined): ProofRequired {
  if (!text) return "unknown";

  const hasOptionalCap = OPTIONAL_WITH_CAP_PATTERNS.some((re) => re.test(text));
  if (hasOptionalCap) return "optional";

  const saysNoProof = NO_PROOF_PATTERNS.some((re) => re.test(text));
  const saysProofRequired = PROOF_REQUIRED_PATTERNS.some((re) => re.test(text));

  // If the source both offers a no-proof path AND requires proof for a larger
  // award, that's the "optional" (capped) case.
  if (saysNoProof && saysProofRequired) return "optional";
  if (saysNoProof) return "no";
  if (saysProofRequired) return "yes";
  return "unknown";
}

/**
 * No-proof filing is "allowed" only when the source explicitly offers a path to file
 * without proof (proofRequired resolves to "no" or "optional"). Conservative by design.
 */
export function detectNoProofAllowed(text: string | null | undefined): boolean {
  const req = detectProofRequirement(text);
  return req === "no" || req === "optional";
}

/** Extract a stated no-proof cap like "$25" / "up to $25.00", or null. */
export function extractNoProofLimit(text: string | null | undefined): string | null {
  if (!text) return null;
  const m = text.match(/(?:up\s+to|maximum\s+of|capped\s+at|limited\s+to)\s*\$\s?([\d,]+(?:\.\d{2})?)/i);
  return m ? `$${m[1]}` : null;
}
