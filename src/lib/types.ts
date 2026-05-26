// Domain types for the pure logic layer. Kept independent of the Prisma runtime so
// lib/* functions are trivially unit-testable. String-literal unions mirror the
// Postgres enums in prisma/schema.prisma.

export type SettlementStatus = "open" | "pending" | "closed" | "paid" | "unknown";
export type ProofRequired = "yes" | "no" | "optional" | "unknown";
export type EvidenceSourceType = "upload" | "gmail" | "csv" | "manual";
export type VerificationStatus =
  | "verified"
  | "needs_review"
  | "secondary_only"
  | "rejected"
  | "test_data";
export type SourceType =
  | "official_site"
  | "claim_form"
  | "long_notice"
  | "admin_page"
  | "government"
  | "court"
  | "discovery"
  | "news"
  | "unknown";
export type LinkStatus = "ok" | "broken" | "redirected" | "suspicious" | "unknown";
export type UserStatus =
  | "saved"
  | "filed"
  | "pending"
  | "paid"
  | "missed"
  | "not_eligible"
  | "ignored";

/** The subset of Settlement fields the logic layer reads. */
export interface SettlementLike {
  id?: string;
  slug?: string;
  title: string;
  defendantCompany: string;
  brands: string[];
  category: string;
  officialWebsiteUrl?: string | null;
  claimFormUrl?: string | null;
  administrator?: string | null;
  status: SettlementStatus;
  claimDeadline?: Date | string | null;
  payoutEstimateMin?: number | string | null;
  payoutEstimateMax?: number | string | null;
  payoutNotes?: string | null;
  proofRequired: ProofRequired;
  noProofAllowed?: boolean;
  noProofLimit?: string | null;
  eligibilitySummary?: string | null;
  claimPeriodStart?: Date | string | null;
  claimPeriodEnd?: Date | string | null;
  coveredLocations: string[];
  sourceUrls: string[];
  sourceConfidenceScore?: number;
  verificationStatus?: VerificationStatus;
  isPublic?: boolean;
  isTestData?: boolean;
  createdAt?: Date | string;
  lastVerifiedAt?: Date | string | null;
}

export interface CompanyAliasLike {
  companyName: string;
  alias: string;
  parentCompany?: string | null;
  brandNames: string[];
}

export interface EvidenceLike {
  merchant?: string | null;
  brand?: string | null;
  product?: string | null;
  transactionDate?: Date | string | null;
  amount?: number | string | null;
  evidenceType?: string | null;
}
