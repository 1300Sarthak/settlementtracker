import { prisma } from "@/lib/db";
import { rankSettlements, type SortMode } from "@/lib/ranking";
import { isOpen, daysUntil } from "@/lib/dates";
import { isPubliclyVisible } from "@/lib/ingestion/integrity";
import type { Settlement } from "@/generated/prisma";
import type { SettlementLike, VerificationStatus } from "@/lib/types";

/**
 * Plain, serializable view of a Settlement (Decimals -> numbers). Safe to pass
 * from server components to client components and to return as JSON. Satisfies
 * SettlementLike so it flows directly into the logic layer (ranking, eligibility).
 */
export interface SettlementView extends SettlementLike {
  id: string;
  slug: string;
  exclusionDeadline: string | null;
  objectionDeadline: string | null;
  finalApprovalHearing: string | null;
  claimFormUrl: string | null;
  officialWebsiteUrl: string | null;
  longFormNoticeUrl: string | null;
  courtDocumentsUrl: string | null;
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
  verificationStatus: VerificationStatus;
  isPublic: boolean;
  isTestData: boolean;
  rejectionReason: string | null;
  verificationNotes: string | null;
  // Override SettlementLike's loose date types with ISO strings for serialization.
  claimDeadline: string | null;
  claimPeriodStart: string | null;
  claimPeriodEnd: string | null;
  createdAt: string;
  lastVerifiedAt: string | null;
  lastScrapedAt: string | null;
  publishedAt: string | null;
  nextReverifyAt: string | null;
}

const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);
const num = (d: { toString(): string } | null | undefined): number | null =>
  d === null || d === undefined ? null : Number(d.toString());

export function toView(s: Settlement): SettlementView {
  return {
    id: s.id,
    slug: s.slug,
    title: s.title,
    defendantCompany: s.defendantCompany,
    brands: s.brands,
    category: s.category,
    officialWebsiteUrl: s.officialWebsiteUrl,
    claimFormUrl: s.claimFormUrl,
    longFormNoticeUrl: s.longFormNoticeUrl,
    courtDocumentsUrl: s.courtDocumentsUrl,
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
    verificationStatus: s.verificationStatus,
    isPublic: s.isPublic,
    isTestData: s.isTestData,
    rejectionReason: s.rejectionReason,
    verificationNotes: s.verificationNotes,
    scamFlags: s.scamFlags,
    lastVerifiedAt: iso(s.lastVerifiedAt),
    lastScrapedAt: iso(s.lastScrapedAt),
    publishedAt: iso(s.publishedAt),
    nextReverifyAt: iso(s.nextReverifyAt),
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
}

export interface QueryOptions {
  /** Admin preview returns ALL rows regardless of public eligibility. */
  adminPreview?: boolean;
}

/** Show test data only in dev when explicitly enabled. Never in production. */
function showTestData(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.NEXT_PUBLIC_SHOW_TEST_DATA === "true"
  );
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
  filters: SettlementFilters = {},
  opts: QueryOptions = {}
): Promise<SettlementView[]> {
  const rows = await prisma.settlement.findMany({ orderBy: { createdAt: "desc" } });
  let views = rows.map(toView);
  const now = new Date();

  // Public path: re-assert the data-integrity rules so unverified / non-public /
  // test rows can never leak into a public list (plan Phase 19). Test data is
  // surfaced only in dev with NEXT_PUBLIC_SHOW_TEST_DATA=true.
  if (!opts.adminPreview) {
    const allowTest = showTestData();
    views = views.filter((s) => isPubliclyVisible(s) || (allowTest && s.isTestData));
  }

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

export async function getSettlementBySlug(slug: string): Promise<SettlementView | null> {
  const row = await prisma.settlement.findUnique({ where: { slug } });
  return row ? toView(row) : null;
}

/** Distinct categories among publicly-visible settlements (for filter UIs). */
export async function getCategories(): Promise<string[]> {
  const views = await querySettlements();
  return [...new Set(views.map((v) => v.category))].sort();
}
