import { z } from "zod";

/**
 * Zod schemas. `extractionSchema` mirrors the Phase 5 JSON schema exactly and is
 * used to validate LLM output. The API input schemas validate request bodies.
 */

const nullableStr = z.string().nullable();

export const sourceEvidenceSchema = z.object({
  deadline: nullableStr.optional(),
  proof_required: nullableStr.optional(),
  eligibility: nullableStr.optional(),
  payout: nullableStr.optional(),
});

// Matches the Phase 5 extraction JSON schema. All fields nullable — the prompt
// instructs the model to return null rather than guess.
export const extractionSchema = z.object({
  title: nullableStr,
  defendant_company: nullableStr,
  brands: z.array(z.string()).nullable().default([]),
  administrator: nullableStr,
  case_name: nullableStr,
  case_number: nullableStr,
  official_website_url: nullableStr,
  claim_form_url: nullableStr,
  status: nullableStr,
  claim_deadline: nullableStr,
  exclusion_deadline: nullableStr,
  objection_deadline: nullableStr,
  final_approval_hearing: nullableStr,
  proof_required: nullableStr,
  no_proof_allowed: z.boolean().nullable().default(false),
  no_proof_limit: nullableStr,
  eligibility_summary: nullableStr,
  claim_period_start: nullableStr,
  claim_period_end: nullableStr,
  covered_locations: z.array(z.string()).nullable().default([]),
  payout_estimate_min: nullableStr,
  payout_estimate_max: nullableStr,
  payout_notes: nullableStr,
  required_documents: z.array(z.string()).nullable().default([]),
  payment_methods: z.array(z.string()).nullable().default([]),
  source_evidence: sourceEvidenceSchema.nullable().optional(),
  confidence_score: z.number().min(0).max(100).default(0),
});

export type ExtractionResult = z.infer<typeof extractionSchema>;

// ---- API request schemas --------------------------------------------------

export const wizardAnswersSchema = z.object({
  settlementId: z.string(),
  usedProductOrService: z.boolean(),
  approxPurchaseDate: z.string().nullable().optional(),
  stateOfResidence: z.string().nullable().optional(),
  hasProof: z.boolean(),
  proofTypes: z.array(z.string()).optional(),
  noticeId: z.string().nullable().optional(),
  alreadyFiled: z.boolean().optional(),
  inExcludedGroup: z.boolean().optional(),
  certifyTruthful: z.boolean(),
});

export const trackerUpsertSchema = z.object({
  settlementId: z.string(),
  userStatus: z
    .enum(["saved", "filed", "pending", "paid", "missed", "not_eligible", "ignored"])
    .optional(),
  notes: z.string().max(2000).optional(),
  matchScore: z.number().min(0).max(100).optional(),
  proofStatus: z.string().optional(),
});

export const manualEvidenceSchema = z.object({
  merchant: z.string().optional(),
  brand: z.string().optional(),
  product: z.string().optional(),
  transactionDate: z.string().optional(),
  amount: z.number().optional(),
  evidenceType: z.string().optional(),
});

export const reminderSchema = z.object({
  settlementId: z.string(),
  reminderDate: z.string(),
});

export const extractRequestSchema = z.object({
  url: z.string().url(),
  html: z.string().min(1),
});

// Admin bulk-import item. Only title/defendant/category are required; everything
// else is optional. Imported rows are created UNVERIFIED and UNPUBLISHED.
export const importSettlementSchema = z.object({
  title: z.string().min(1),
  defendantCompany: z.string().min(1),
  category: z.string().min(1),
  brands: z.array(z.string()).optional(),
  officialWebsiteUrl: z.string().optional(),
  claimFormUrl: z.string().optional(),
  administrator: z.string().optional(),
  court: z.string().optional(),
  caseName: z.string().optional(),
  caseNumber: z.string().optional(),
  status: z.enum(["open", "pending", "closed", "paid", "unknown"]).optional(),
  claimDeadline: z.string().optional(),
  exclusionDeadline: z.string().optional(),
  objectionDeadline: z.string().optional(),
  finalApprovalHearing: z.string().optional(),
  payoutEstimateMin: z.number().optional(),
  payoutEstimateMax: z.number().optional(),
  payoutNotes: z.string().optional(),
  proofRequired: z.enum(["yes", "no", "optional", "unknown"]).optional(),
  noProofAllowed: z.boolean().optional(),
  noProofLimit: z.string().optional(),
  eligibilitySummary: z.string().optional(),
  eligibilityFullText: z.string().optional(),
  claimPeriodStart: z.string().optional(),
  claimPeriodEnd: z.string().optional(),
  coveredLocations: z.array(z.string()).optional(),
  requiredDocuments: z.array(z.string()).optional(),
  paymentMethods: z.array(z.string()).optional(),
  sourceUrls: z.array(z.string()).optional(),
  sourceConfidenceScore: z.number().optional(),
});

export const importRequestSchema = z.object({
  settlements: z.array(importSettlementSchema).min(1),
});
