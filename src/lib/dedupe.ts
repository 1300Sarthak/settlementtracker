import type { SettlementLike } from "@/lib/types";
import { normalizeName } from "@/lib/matching";

/**
 * Duplicate settlement detection (plan Phase 14). Two settlements are likely the
 * same when they share a case number, or share a normalized defendant AND have a
 * highly similar title. Used by the admin data-quality dashboard.
 */

function tokens(s: string): Set<string> {
  return new Set(
    normalizeName(s)
      .split(" ")
      .filter((t) => t.length > 2)
  );
}

/** Jaccard similarity of title tokens (0-1). */
export function titleSimilarity(a: string, b: string): number {
  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  return inter / (ta.size + tb.size - inter);
}

export function isLikelyDuplicate(
  a: Pick<SettlementLike, "title" | "defendantCompany"> & { caseNumber?: string | null },
  b: Pick<SettlementLike, "title" | "defendantCompany"> & { caseNumber?: string | null }
): boolean {
  if (a.caseNumber && b.caseNumber && a.caseNumber.trim() === b.caseNumber.trim()) return true;
  const sameCompany = normalizeName(a.defendantCompany) === normalizeName(b.defendantCompany);
  return sameCompany && titleSimilarity(a.title, b.title) >= 0.6;
}

/** Return index pairs [i, j] of likely duplicates within a list. */
export function findDuplicatePairs(
  settlements: (Pick<SettlementLike, "title" | "defendantCompany"> & { caseNumber?: string | null })[]
): [number, number][] {
  const pairs: [number, number][] = [];
  for (let i = 0; i < settlements.length; i++) {
    for (let j = i + 1; j < settlements.length; j++) {
      if (isLikelyDuplicate(settlements[i], settlements[j])) pairs.push([i, j]);
    }
  }
  return pairs;
}
