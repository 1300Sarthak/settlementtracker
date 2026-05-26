import { prisma } from "@/lib/db";
import { fetchSource, writeSnapshot, sha256 } from "@/lib/ingestion/fetchService";
import { classifySource } from "@/lib/ingestion/officialSource";
import { extractListing, PROMPT_VERSION } from "@/lib/ingestion/extractionService";
import { checkLink } from "@/lib/ingestion/linkCheck";
import { verifyExtraction } from "@/lib/ingestion/verification";
import { checkUrl } from "@/lib/antiScam";
import { htmlToText } from "@/lib/extraction";
import { normalizeDate } from "@/lib/dates";
import { makeSlug } from "@/lib/slug";
import type { ExtractionResultV2 } from "@/lib/schemas";
import type { Prisma, SourceType } from "@/generated/prisma";

/**
 * Ingestion pipeline (plan Phase 4). Composes: fetch → classify official source →
 * extract → link-check claim form → verify → persist as a needs_review settlement
 * with its source + extraction run. NEVER publishes (isPublic stays false); a human
 * publishes from the review queue. Defensive: any failure yields a needs_review /
 * failed outcome rather than a bad public listing.
 */

export interface IngestOptions {
  settlementName?: string | null;
  /** allow injecting fetch/network for tests */
  fetchFn?: typeof fetch;
}

export interface IngestOutcome {
  ok: boolean;
  settlementId?: string;
  verificationStatus?: string;
  errors: string[];
  warnings: string[];
  confidence?: number;
}

function mapToSettlement(d: ExtractionResultV2): Prisma.SettlementCreateInput {
  return {
    slug: makeSlug(d.title ?? d.defendant_company ?? "settlement"),
    title: d.title ?? "Untitled settlement",
    defendantCompany: d.defendant_company ?? "Unknown",
    category: d.category ?? "Uncategorized",
    brands: d.brands ?? [],
    administrator: d.administrator,
    caseName: d.case_name,
    caseNumber: d.case_number,
    court: d.court,
    officialWebsiteUrl: d.official_website_url,
    claimFormUrl: d.claim_form_url,
    longFormNoticeUrl: d.long_form_notice_url,
    courtDocumentsUrl: d.court_documents_url,
    status: d.status,
    claimDeadline: normalizeDate(d.claim_deadline),
    exclusionDeadline: normalizeDate(d.exclusion_deadline),
    objectionDeadline: normalizeDate(d.objection_deadline),
    finalApprovalHearing: normalizeDate(d.final_approval_hearing),
    claimPeriodStart: normalizeDate(d.claim_period_start),
    claimPeriodEnd: normalizeDate(d.claim_period_end),
    coveredLocations: d.covered_locations ?? [],
    eligibilitySummary: d.eligibility_summary,
    eligibilityFullText: d.eligibility_full_text,
    proofRequired: d.proof_required,
    noProofAllowed: d.no_proof_allowed ?? false,
    noProofLimit: d.no_proof_limit,
    payoutEstimateMin: d.payout_estimate_min ?? null,
    payoutEstimateMax: d.payout_estimate_max ?? null,
    payoutNotes: d.payout_notes,
    paymentMethods: d.payment_methods ?? [],
    requiredDocuments: d.required_documents ?? [],
    sourceUrls: [d.official_website_url, d.claim_form_url, d.long_form_notice_url].filter(Boolean) as string[],
  };
}

/** Find an existing settlement to update (idempotency), else null. */
async function findExisting(d: ExtractionResultV2) {
  if (d.case_number) {
    const byCase = await prisma.settlement.findFirst({ where: { caseNumber: d.case_number } });
    if (byCase) return byCase;
  }
  if (d.official_website_url) {
    const byUrl = await prisma.settlement.findFirst({ where: { officialWebsiteUrl: d.official_website_url } });
    if (byUrl) return byUrl;
  }
  if (d.title) {
    return prisma.settlement.findFirst({ where: { title: d.title, defendantCompany: d.defendant_company ?? undefined } });
  }
  return null;
}

export async function ingestFromUrl(url: string, opts: IngestOptions = {}): Promise<IngestOutcome> {
  const fetched = await fetchSource(url, { fetchFn: opts.fetchFn });
  if (!fetched.ok || !fetched.html) {
    return { ok: false, errors: [`fetch failed: ${fetched.error ?? fetched.httpStatus}`], warnings: [] };
  }
  return ingestFromHtml(url, fetched.html, {
    settlementName: opts.settlementName,
    fetchFn: opts.fetchFn,
    httpStatus: fetched.httpStatus,
    finalUrl: fetched.finalUrl,
  });
}

// Ingest from already-obtained HTML (used by the paste-HTML extractor and by
// ingestFromUrl after fetching). Same verify/persist path; never publishes.
export async function ingestFromHtml(
  url: string,
  html: string,
  opts: IngestOptions & {
    httpStatus?: number | null;
    finalUrl?: string | null;
    sourceTypeOverride?: SourceType;
  } = {}
): Promise<IngestOutcome> {
  const text = htmlToText(html);
  const contentHash = sha256(html);

  const classification = classifySource({ url, text, settlementName: opts.settlementName });
  const sourceType = opts.sourceTypeOverride ?? classification.sourceType;
  const extraction = await extractListing({ url, text, html, settlementName: opts.settlementName });
  if (!extraction.ok || !extraction.data) {
    return { ok: false, errors: extraction.validationErrors.length ? extraction.validationErrors : ["extraction failed"], warnings: [] };
  }
  const data = extraction.data;

  // Link-check the claim form, if present.
  let claimLinkOk: boolean | null = null;
  if (data.claim_form_url) {
    const lc = await checkLink(data.claim_form_url, opts.fetchFn ?? fetch);
    claimLinkOk = lc.ok && lc.linkStatus !== "suspicious";
  }

  const recognizedAdmin = checkUrl(url).knownAdministrator;
  const verification = verifyExtraction(data, {
    isOfficial: classification.isOfficial,
    fetchOk: true,
    claimLinkOk,
    recognizedAdmin,
    contentAgeDays: 0,
  });

  // Persist snapshot + settlement + source + extraction run.
  const snapshotPath = await writeSnapshot(contentHash, html);
  const base = mapToSettlement(data);
  const existing = await findExisting(data);

  const settlement = existing
    ? await prisma.settlement.update({
        where: { id: existing.id },
        data: {
          ...base,
          slug: existing.slug, // keep stable slug
          verificationStatus: verification.verificationStatus,
          sourceConfidenceScore: verification.sourceConfidenceScore,
          scamFlags: verification.scamFlags,
          verificationNotes: verification.notes,
          lastScrapedAt: new Date(),
          // isPublic and lastVerifiedAt are only set by admin publish/verify.
        },
      })
    : await prisma.settlement.create({
        data: {
          ...base,
          verificationStatus: verification.verificationStatus,
          sourceConfidenceScore: verification.sourceConfidenceScore,
          scamFlags: verification.scamFlags,
          verificationNotes: verification.notes,
          lastScrapedAt: new Date(),
          isPublic: false,
          isTestData: false,
        },
      });

  const source = await prisma.settlementSource.create({
    data: {
      settlementId: settlement.id,
      url,
      sourceType,
      fetchedAt: new Date(),
      httpStatus: opts.httpStatus ?? null,
      finalUrlAfterRedirect: opts.finalUrl ?? null,
      contentHash,
      rawHtmlSnapshotPath: snapshotPath,
      extractedText: text.slice(0, 20000),
      evidenceJson: (data.source_evidence ?? {}) as Prisma.InputJsonValue,
      isOfficial: classification.isOfficial,
      linkStatus: claimLinkOk === false ? "broken" : "ok",
    },
  });

  await prisma.extractionRun.create({
    data: {
      settlementSourceId: source.id,
      modelName: extraction.modelName,
      promptVersion: PROMPT_VERSION,
      extractedJson: data as unknown as Prisma.InputJsonValue,
      validationErrors: verification.validation.errors as unknown as Prisma.InputJsonValue,
      confidenceScore: extraction.confidence,
    },
  });

  if (data.claim_form_url) {
    await prisma.linkCheck.create({
      data: {
        settlementId: settlement.id,
        url: data.claim_form_url,
        ok: claimLinkOk === true,
        finalUrl: null,
      },
    });
  }

  return {
    ok: true,
    settlementId: settlement.id,
    verificationStatus: verification.verificationStatus,
    errors: verification.validation.errors,
    warnings: verification.validation.warnings,
    confidence: verification.sourceConfidenceScore,
  };
}
