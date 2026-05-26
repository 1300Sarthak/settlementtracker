import Anthropic from "@anthropic-ai/sdk";
import { extractionSchemaV2, type ExtractionResultV2 } from "@/lib/schemas";
import { htmlToText } from "@/lib/extraction";
import { detectProofRequirement, detectNoProofAllowed, extractNoProofLimit } from "@/lib/proof";
import { normalizeDate } from "@/lib/dates";
import { parseAnchors, dedupeAnchors } from "@/lib/ingestion/discovery/anchors";

// htmlToText drops anchor hrefs, but the claim-form / notice URLs matter. Pull the
// relevant links back out and append them so both the LLM and heuristic can see them.
function linkAppendix(html: string, url: string): string {
  const relevant = dedupeAnchors(parseAnchors(html, url)).filter((a) =>
    /claim|file|notice|settlement|submit/i.test(`${a.text} ${a.href}`)
  );
  if (relevant.length === 0) return "";
  const lines = relevant.slice(0, 15).map((a) => `- ${a.text}: ${a.href}`);
  return `\n\nLinks found on page:\n${lines.join("\n")}`;
}

/**
 * Structured extraction (plan Phase 6). Uses Claude when ANTHROPIC_API_KEY is set;
 * otherwise a deterministic HEURISTIC fallback (lib/proof + regex) so the whole
 * pipeline and the tests run end-to-end without a key. The heuristic is deliberately
 * conservative and low-confidence, so heuristic results always route to human review.
 */

export const PROMPT_VERSION = "phase6-v1";

// Phase-6 prompt — used verbatim.
export const EXTRACTION_PROMPT_V2 = `You are extracting structured data from a class-action settlement, refund program, claims administrator page, court-approved notice, or government refund page.

Return JSON only.

Do not guess.
Do not infer facts that are not stated.
Do not invent payout numbers.
Do not invent deadlines.
Do not mark proof as not required unless the source explicitly says proof is not required, documentation is not required, no proof of purchase is needed, or the official claim form clearly allows a claim without uploading proof.
If proof is optional or proof increases payout, mark proof_required as "optional".
If unclear, mark proof_required as "unknown".
If a field is missing, return null.
Every important field must include a short evidence quote copied from the source text.
Use ISO date format YYYY-MM-DD when possible.
If the date has a time zone or exact time, include it in notes.
Do not output markdown.

JSON schema:
{
  "title": string | null,
  "defendant_company": string | null,
  "brands": string[],
  "category": string | null,
  "administrator": string | null,
  "case_name": string | null,
  "case_number": string | null,
  "court": string | null,
  "status": "open" | "pending" | "closed" | "paid" | "unknown",
  "official_website_url": string | null,
  "claim_form_url": string | null,
  "long_form_notice_url": string | null,
  "court_documents_url": string | null,
  "claim_deadline": string | null,
  "exclusion_deadline": string | null,
  "objection_deadline": string | null,
  "final_approval_hearing": string | null,
  "claim_period_start": string | null,
  "claim_period_end": string | null,
  "covered_locations": string[],
  "eligibility_summary": string | null,
  "eligibility_full_text": string | null,
  "proof_required": "yes" | "no" | "optional" | "unknown",
  "no_proof_allowed": boolean | null,
  "no_proof_limit": string | null,
  "payout_estimate_min": number | null,
  "payout_estimate_max": number | null,
  "payout_notes": string | null,
  "payment_methods": string[],
  "required_documents": string[],
  "source_evidence": {
    "title": string | null,
    "deadline": string | null,
    "eligibility": string | null,
    "proof_required": string | null,
    "payout": string | null,
    "claim_form": string | null,
    "administrator": string | null
  },
  "uncertainties": string[],
  "confidence_score": number
}`;

export interface ExtractionServiceResult {
  ok: boolean;
  data: ExtractionResultV2 | null;
  confidence: number;
  modelName: string; // "claude-sonnet-4-6" | "heuristic"
  validationErrors: string[];
  error?: string;
}

export function isLlmAvailable(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

export async function extractListing(input: {
  url: string;
  text?: string | null;
  html?: string | null;
  settlementName?: string | null;
}): Promise<ExtractionServiceResult> {
  let text = (input.text ?? (input.html ? htmlToText(input.html) : "")) || "";
  if (input.html) text += linkAppendix(input.html, input.url);
  if (!text.trim()) {
    return { ok: false, data: null, confidence: 0, modelName: "none", validationErrors: ["empty source text"], error: "empty source text" };
  }
  return isLlmAvailable() ? extractWithLlm(input.url, text) : { ...heuristicExtract(input.url, text, input.settlementName), modelName: "heuristic" };
}

async function extractWithLlm(url: string, text: string): Promise<ExtractionServiceResult> {
  const modelName = "claude-sonnet-4-6";
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
    const msg = await client.messages.create({
      model: modelName,
      max_tokens: 2500,
      system: [{ type: "text", text: EXTRACTION_PROMPT_V2, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: `Source URL: ${url}\n\nPage content:\n"""\n${text.slice(0, 24000)}\n"""` }],
    });
    const raw = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    return parseAndValidate(raw, modelName);
  } catch (err) {
    return { ok: false, data: null, confidence: 0, modelName, validationErrors: ["llm request failed"], error: (err as Error).message };
  }
}

/** Parse LLM JSON output and validate against the Phase-6 Zod schema. */
export function parseAndValidate(raw: string, modelName: string): ExtractionServiceResult {
  const json = extractJsonBlock(raw);
  if (!json) return { ok: false, data: null, confidence: 0, modelName, validationErrors: ["no JSON in output"], error: "no JSON in output" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, data: null, confidence: 0, modelName, validationErrors: ["invalid JSON"], error: "invalid JSON" };
  }
  const result = extractionSchemaV2.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      data: null,
      confidence: 0,
      modelName,
      validationErrors: result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      error: "schema validation failed",
    };
  }
  return { ok: true, data: result.data, confidence: result.data.confidence_score ?? 0, modelName, validationErrors: [] };
}

// ---- Heuristic fallback ---------------------------------------------------

/** Deterministic, conservative extraction without an LLM. Low confidence by design. */
export function heuristicExtract(
  url: string,
  text: string,
  settlementName?: string | null
): Omit<ExtractionServiceResult, "modelName"> {
  const proof = detectProofRequirement(text);
  const noProof = detectNoProofAllowed(text);
  const noProofLimit = extractNoProofLimit(text);

  const deadline = findDateNear(text, /(claim|file|submission)[^.]{0,40}?(deadline|by)/i) ?? findDateNear(text, /deadline/i);
  const payout = findPayoutRange(text);

  const data: ExtractionResultV2 = {
    title: settlementName ?? null,
    defendant_company: null,
    brands: [],
    category: null,
    administrator: null,
    case_name: null,
    case_number: matchOne(text, /\b(?:case|civil action) no\.?\s*([\w:\-]+)/i),
    court: null,
    status: deadline ? "open" : "unknown",
    official_website_url: url,
    claim_form_url: matchOne(text, /https?:\/\/\S*(?:claim|file)\S*/i),
    long_form_notice_url: null,
    court_documents_url: null,
    claim_deadline: deadline,
    exclusion_deadline: null,
    objection_deadline: null,
    final_approval_hearing: null,
    claim_period_start: null,
    claim_period_end: null,
    covered_locations: [],
    eligibility_summary: null,
    eligibility_full_text: null,
    proof_required: proof,
    no_proof_allowed: noProof,
    no_proof_limit: noProofLimit,
    payout_estimate_min: payout.min,
    payout_estimate_max: payout.max,
    payout_notes: payout.note,
    payment_methods: [],
    required_documents: [],
    source_evidence: {
      deadline: deadline ? snippetAround(text, deadline) : null,
      proof_required: proof !== "unknown" ? snippetAround(text, "proof") : null,
      payout: payout.max != null ? snippetAround(text, "$") : null,
    },
    uncertainties: ["heuristic extraction (no LLM) — verify all fields against the official source"],
    confidence_score: heuristicConfidence(proof, deadline, payout.max != null),
  };

  return { ok: true, data, confidence: data.confidence_score, validationErrors: [] };
}

function heuristicConfidence(proof: string, deadline: string | null, hasPayout: boolean): number {
  // Capped well below the 70 review threshold — heuristic always needs review.
  let c = 35;
  if (proof !== "unknown") c += 5;
  if (deadline) c += 8;
  if (hasPayout) c += 5;
  return Math.min(c, 55);
}

function matchOne(text: string, re: RegExp): string | null {
  const m = text.match(re);
  return m ? (m[1] ?? m[0]).trim() : null;
}

const DATE_RE =
  /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s+\d{4}\b|\b\d{1,2}\/\d{1,2}\/\d{4}\b|\b\d{4}-\d{2}-\d{2}\b/i;

function findDateNear(text: string, contextRe: RegExp): string | null {
  const m = text.match(contextRe);
  if (!m || m.index === undefined) return null;
  const window = text.slice(m.index, m.index + 160);
  const d = window.match(DATE_RE);
  const iso = d ? normalizeDate(d[0]) : null;
  return iso ? iso.toISOString().slice(0, 10) : null;
}

function findPayoutRange(text: string): { min: number | null; max: number | null; note: string | null } {
  const amounts = [...text.matchAll(/\$\s?([\d,]+(?:\.\d{2})?)/g)].map((m) => Number(m[1].replace(/,/g, "")));
  const valid = amounts.filter((n) => !Number.isNaN(n) && n > 0 && n < 1_000_000);
  if (valid.length === 0) return { min: null, max: null, note: null };
  return { min: Math.min(...valid), max: Math.max(...valid), note: "Heuristic payout estimate — verify against source." };
}

function snippetAround(text: string, needle: string, span = 120): string {
  const i = text.toLowerCase().indexOf(needle.toLowerCase());
  if (i === -1) return text.slice(0, span);
  return text.slice(Math.max(0, i - 20), i + span).trim();
}

function extractJsonBlock(raw: string): string | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  for (let i = start; i < candidate.length; i++) {
    if (candidate[i] === "{") depth++;
    else if (candidate[i] === "}") {
      depth--;
      if (depth === 0) return candidate.slice(start, i + 1);
    }
  }
  return null;
}
