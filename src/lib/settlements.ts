import { prisma } from "@/lib/db";
import { rankSettlements, type SortMode } from "@/lib/ranking";
import { isOpen, daysUntil } from "@/lib/dates";
import type { Settlement } from "@/generated/prisma";
import type { SettlementLike } from "@/lib/types";

/**
 * Plain, serializable view of a Settlement (Decimals -> numbers). Safe to pass
 * from server components to client components and to return as JSON. Satisfies
 * SettlementLike so it flows directly into the logic layer (ranking, eligibility).
 */
export interface SettlementView extends SettlementLike {
  id: string;
  exclusionDeadline: string | null;
  objectionDeadline: string | null;
  finalApprovalHearing: string | null;
  claimFormUrl: string | null;
  officialWebsiteUrl: string | null;
  administrator: string | null;
  court: string | null;
  caseName: string | null;
  caseNumber: string | null;
  payoutNotes: string | null;
  noProofLimit: string | null;
  eligibilityFullText: string | null;
  requiredDocuments: string[];
  paymentMethods: string[];
  scamFlags: string[];
  published: boolean;
  // Override SettlementLike's loose date types with ISO strings for serialization.
  claimDeadline: string | null;
  claimPeriodStart: string | null;
  claimPeriodEnd: string | null;
  createdAt: string;
  lastVerifiedAt: string | null;
}

const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);
const num = (d: { toString(): string } | null | undefined): number | null =>
  d === null || d === undefined ? null : Number(d.toString());

export function toView(s: Settlement): SettlementView {
  return {
    id: s.id,
    title: s.title,
    defendantCompany: s.defendantCompany,
    brands: s.brands,
    category: s.category,
    officialWebsiteUrl: s.officialWebsiteUrl,
    claimFormUrl: s.claimFormUrl,
    administrator: s.administrator,
    court: s.court,
    caseName: s.caseName,
    caseNumber: s.caseNumber,
    status: s.status,
    claimDeadline: iso(s.claimDeadline),
    exclusionDeadline: iso(s.exclusionDeadline),
    objectionDeadline: iso(s.objectionDeadline),
    finalApprovalHearing: iso(s.finalApprovalHearing),
    payoutEstimateMin: num(s.payoutEstimateMin),
    payoutEstimateMax: num(s.payoutEstimateMax),
    payoutNotes: s.payoutNotes,
    proofRequired: s.proofRequired,
    noProofAllowed: s.noProofAllowed,
    noProofLimit: s.noProofLimit,
    eligibilitySummary: s.eligibilitySummary,
    eligibilityFullText: s.eligibilityFullText,
    claimPeriodStart: iso(s.claimPeriodStart),
    claimPeriodEnd: iso(s.claimPeriodEnd),
    coveredLocations: s.coveredLocations,
    requiredDocuments: s.requiredDocuments,
    paymentMethods: s.paymentMethods,
    sourceUrls: s.sourceUrls,
    sourceConfidenceScore: s.sourceConfidenceScore,
    verified: s.verified,
    published: s.published,
    scamFlags: s.scamFlags,
    lastVerifiedAt: iso(s.lastVerifiedAt),
    createdAt: s.createdAt.toISOString(),
  };
}

export interface SettlementFilters {
  q?: string;
  openOnly?: boolean;
  proof?: "no" | "yes"; // "no" => no-proof (no/optional); "yes" => proof required
  deadlineWithinDays?: number;
  category?: string;
  location?: "nationwide" | "state";
  sort?: SortMode;
  /** include unpublished rows (admin only). */
  includeUnpublished?: boolean;
}

function isNationwide(s: SettlementView): boolean {
  return s.coveredLocations.some((l) => /nationwide|all states|united states|usa/i.test(l));
}

function matchesSearch(s: SettlementView, q: string): boolean {
  const hay = [s.title, s.defendantCompany, s.category, s.eligibilitySummary ?? "", ...s.brands]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => hay.includes(term));
}

/** Query, filter, and rank settlements. In-memory filtering is fine at MVP scale;
 *  push hot filters to SQL when the table grows. */
export async function querySettlements(
  filters: SettlementFilters = {}
): Promise<SettlementView[]> {
  const rows = await prisma.settlement.findMany({
    where: filters.includeUnpublished ? {} : { published: true },
    orderBy: { createdAt: "desc" },
  });
  let views = rows.map(toView);
  const now = new Date();

  if (filters.q) views = views.filter((s) => matchesSearch(s, filters.q!));
  if (filters.openOnly) views = views.filter((s) => isOpen(s, now));

  if (filters.proof === "no") {
    views = views.filter(
      (s) => s.noProofAllowed === true || s.proofRequired === "no" || s.proofRequired === "optional"
    );
  } else if (filters.proof === "yes") {
    views = views.filter((s) => s.proofRequired === "yes");
  }

  if (filters.deadlineWithinDays !== undefined) {
    const within = filters.deadlineWithinDays;
    views = views.filter((s) => {
      const days = daysUntil(s.claimDeadline, now);
      return days !== null && days >= 0 && days <= within;
    });
  }

  if (filters.category) {
    views = views.filter((s) => s.category.toLowerCase() === filters.category!.toLowerCase());
  }

  if (filters.location === "nationwide") views = views.filter(isNationwide);
  else if (filters.location === "state") views = views.filter((s) => !isNationwide(s));

  return rankSettlements(views, {
    sort: filters.sort ?? "default",
    noProofPreferred: filters.proof === "no",
    now,
  }) as SettlementView[];
}

/** Build filters from URL search params (used by pages and the API route). */
export function parseFilters(sp: Record<string, string | string[] | undefined>): SettlementFilters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]?.[0] : (sp[k] as string | undefined));
  const proof = one("proof");
  const deadline = one("deadline");
  const location = one("location");
  const sort = one("sort");
  return {
    q: one("q") || undefined,
    openOnly: one("open") === "1",
    proof: proof === "no" || proof === "yes" ? proof : undefined,
    deadlineWithinDays: deadline ? Number(deadline) : undefined,
    category: one("category") || undefined,
    location: location === "nationwide" || location === "state" ? location : undefined,
    sort: (sort as SettlementFilters["sort"]) || undefined,
  };
}

export async function getSettlement(id: string): Promise<SettlementView | null> {
  const row = await prisma.settlement.findUnique({ where: { id } });
  return row ? toView(row) : null;
}

/** Distinct categories for filter UIs. */
export async function getCategories(): Promise<string[]> {
  const rows = await prisma.settlement.findMany({
    where: { published: true },
    select: { category: true },
    distinct: ["category"],
    orderBy: { category: "asc" },
  });
  return rows.map((r) => r.category);
}
