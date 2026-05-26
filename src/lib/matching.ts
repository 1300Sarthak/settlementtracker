import type { CompanyAliasLike, EvidenceLike, SettlementLike } from "@/lib/types";
import { normalizeDate } from "@/lib/dates";
import { scoreEligibility, type EligibilityResult } from "@/lib/eligibility";

/**
 * Personal-match engine (plan Phase 1 §4 / Phase 6). Given a user's structured
 * purchase evidence, find open settlements it plausibly matches via:
 * exact company, brand/subsidiary (CompanyAlias), product keyword, date range,
 * and category. Eligibility is scored with certifiedTruthful=false — matching
 * never certifies on the user's behalf; the user does that in the wizard/tracker.
 */

export interface MatchResult {
  settlementId?: string;
  settlement: SettlementLike;
  eligibility: EligibilityResult;
  matchReasons: string[];
  matchedEvidence: EvidenceLike[];
  signals: {
    companyMatch: boolean;
    productMatch: boolean;
    transactionInPeriod: boolean | null;
    proofAvailable: boolean;
  };
}

const COMPANY_SUFFIXES =
  /\b(inc|incorporated|llc|l\.l\.c|corp|corporation|co|company|ltd|limited|plc|the)\b/gi;

/** Normalize a brand/company name for comparison. */
export function normalizeName(name: string | null | undefined): string {
  if (!name) return "";
  return name
    .toLowerCase()
    .replace(/[-.,&'`/]/g, " ")
    .replace(COMPANY_SUFFIXES, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Build a lookup from any normalized alias/brand to the canonical company name(s). */
function buildAliasIndex(aliases: CompanyAliasLike[]): Map<string, Set<string>> {
  const index = new Map<string, Set<string>>();
  const add = (key: string, company: string) => {
    const k = normalizeName(key);
    if (!k) return;
    if (!index.has(k)) index.set(k, new Set());
    index.get(k)!.add(normalizeName(company));
  };
  for (const a of aliases) {
    add(a.alias, a.companyName);
    add(a.companyName, a.companyName);
    if (a.parentCompany) add(a.parentCompany, a.companyName);
    for (const b of a.brandNames ?? []) add(b, a.companyName);
  }
  return index;
}

/** Resolve an evidence name to a set of canonical company names (incl. itself). */
function resolveCompanies(name: string, aliasIndex: Map<string, Set<string>>): Set<string> {
  const norm = normalizeName(name);
  const result = new Set<string>();
  if (norm) result.add(norm);
  const mapped = aliasIndex.get(norm);
  if (mapped) for (const m of mapped) result.add(m);
  return result;
}

const PROOFY_EVIDENCE = /receipt|order|bank|statement|invoice|email|confirmation/i;

function tokenMatch(haystack: string, needle: string): boolean {
  const h = normalizeName(haystack);
  const n = normalizeName(needle);
  if (!h || !n) return false;
  return h.includes(n) || n.includes(h);
}

export function matchEvidenceToSettlements(
  evidence: EvidenceLike[],
  settlements: SettlementLike[],
  aliases: CompanyAliasLike[] = []
): MatchResult[] {
  const aliasIndex = buildAliasIndex(aliases);
  const results: MatchResult[] = [];

  for (const s of settlements) {
    const settlementCompanies = new Set<string>([normalizeName(s.defendantCompany)]);
    for (const b of s.brands) settlementCompanies.add(normalizeName(b));

    const matchedEvidence: EvidenceLike[] = [];
    const matchReasons: string[] = [];
    let companyMatch = false;
    let productMatch = false;
    let transactionInPeriod: boolean | null = null;
    let proofAvailable = false;

    const start = normalizeDate(s.claimPeriodStart);
    const end = normalizeDate(s.claimPeriodEnd);

    for (const e of evidence) {
      let evMatched = false;

      // Company / brand / subsidiary match.
      for (const sourceName of [e.merchant, e.brand].filter(Boolean) as string[]) {
        const resolved = resolveCompanies(sourceName, aliasIndex);
        if ([...resolved].some((r) => r && settlementCompanies.has(r))) {
          companyMatch = true;
          evMatched = true;
          matchReasons.push(`Matched "${sourceName}" to ${s.defendantCompany}.`);
          break;
        }
      }

      // Product keyword match against brands/title/category.
      if (e.product) {
        const productTargets = [s.title, s.category, ...s.brands];
        if (productTargets.some((t) => tokenMatch(t, e.product!))) {
          productMatch = true;
          evMatched = true;
          matchReasons.push(`Product "${e.product}" matches this settlement.`);
        }
      }

      // Date-in-period.
      const txDate = normalizeDate(e.transactionDate);
      if (txDate && (start || end)) {
        const inPeriod = (!start || txDate >= start) && (!end || txDate <= end);
        if (inPeriod) {
          transactionInPeriod = true;
          if (evMatched) matchReasons.push("A matching purchase falls inside the claim period.");
        } else if (transactionInPeriod === null) {
          transactionInPeriod = false;
        }
      }

      if (evMatched) {
        matchedEvidence.push(e);
        if (e.evidenceType && PROOFY_EVIDENCE.test(e.evidenceType)) proofAvailable = true;
      }
    }

    // Only surface a settlement that matched on company or product.
    if (!companyMatch && !productMatch) continue;

    const eligibility = scoreEligibility(
      {
        companyMatch,
        productMatch,
        transactionInPeriod,
        locationMatch: null, // evidence does not assert user residence
        proofAvailable,
        certifiedTruthful: false, // matching never certifies for the user
      },
      s
    );

    results.push({
      settlementId: s.id,
      settlement: s,
      eligibility,
      matchReasons: [...new Set(matchReasons)],
      matchedEvidence,
      signals: { companyMatch, productMatch, transactionInPeriod, proofAvailable },
    });
  }

  // Strongest matches first.
  return results.sort((a, b) => b.eligibility.score - a.eligibility.score);
}
