import type { SettlementLike } from "@/lib/types";
import { normalizeDate, isOpen } from "@/lib/dates";

/** Sort modes exposed in the UI (plan Phase 12). */
export type SortMode =
  | "default"
  | "best-match"
  | "highest-payout"
  | "deadline"
  | "recently-added"
  | "no-proof"
  | "proof-available";

export interface RankOptions {
  sort?: SortMode;
  /** When true, no-proof settlements are preferred in the default ranking. */
  noProofPreferred?: boolean;
  /** Optional per-settlement match score (0-100) keyed by settlement id. */
  matchScores?: Record<string, number>;
  now?: Date;
}

function payoutOf(s: SettlementLike): number {
  const max = s.payoutEstimateMax ?? s.payoutEstimateMin;
  const n = typeof max === "string" ? Number(max) : max;
  return n && !Number.isNaN(n) ? n : 0;
}

function deadlineMs(s: SettlementLike): number {
  const d = normalizeDate(s.claimDeadline);
  return d ? d.getTime() : Number.POSITIVE_INFINITY; // missing deadline sorts last
}

function createdMs(s: SettlementLike): number {
  const d = normalizeDate(s.createdAt);
  return d ? d.getTime() : 0;
}

function verifiedMs(s: SettlementLike): number {
  const d = normalizeDate(s.lastVerifiedAt);
  return d ? d.getTime() : 0;
}

function noProof(s: SettlementLike): boolean {
  return s.noProofAllowed === true || s.proofRequired === "no" || s.proofRequired === "optional";
}

/**
 * Default multi-key ranking (Phase 12):
 * open first → soonest deadline → (no-proof first if preferred) → higher payout →
 * stronger match → higher source confidence → more recently verified.
 */
function defaultCompare(a: SettlementLike, b: SettlementLike, opts: RankOptions): number {
  const now = opts.now ?? new Date();

  const openDiff = Number(isOpen(b, now)) - Number(isOpen(a, now));
  if (openDiff) return openDiff;

  const deadlineDiff = deadlineMs(a) - deadlineMs(b);
  if (deadlineDiff) return deadlineDiff;

  if (opts.noProofPreferred) {
    const npDiff = Number(noProof(b)) - Number(noProof(a));
    if (npDiff) return npDiff;
  }

  const payoutDiff = payoutOf(b) - payoutOf(a);
  if (payoutDiff) return payoutDiff;

  const scores = opts.matchScores ?? {};
  const matchDiff = (scores[b.id ?? ""] ?? 0) - (scores[a.id ?? ""] ?? 0);
  if (matchDiff) return matchDiff;

  const confDiff = (b.sourceConfidenceScore ?? 0) - (a.sourceConfidenceScore ?? 0);
  if (confDiff) return confDiff;

  return verifiedMs(b) - verifiedMs(a);
}

export function rankSettlements(
  settlements: SettlementLike[],
  opts: RankOptions = {}
): SettlementLike[] {
  const list = [...settlements];
  const scores = opts.matchScores ?? {};

  switch (opts.sort) {
    case "highest-payout":
      return list.sort((a, b) => payoutOf(b) - payoutOf(a) || defaultCompare(a, b, opts));
    case "deadline":
      return list.sort((a, b) => deadlineMs(a) - deadlineMs(b) || defaultCompare(a, b, opts));
    case "recently-added":
      return list.sort((a, b) => createdMs(b) - createdMs(a) || defaultCompare(a, b, opts));
    case "best-match":
      return list.sort(
        (a, b) =>
          (scores[b.id ?? ""] ?? 0) - (scores[a.id ?? ""] ?? 0) || defaultCompare(a, b, opts)
      );
    case "no-proof":
      return list.sort(
        (a, b) => Number(noProof(b)) - Number(noProof(a)) || defaultCompare(a, b, opts)
      );
    case "proof-available":
      // "Proof available in my uploads" — same key as best-match here; the route
      // restricts the input set to settlements the user has proof for.
      return list.sort(
        (a, b) =>
          (scores[b.id ?? ""] ?? 0) - (scores[a.id ?? ""] ?? 0) || defaultCompare(a, b, opts)
      );
    default:
      return list.sort((a, b) => defaultCompare(a, b, opts));
  }
}
