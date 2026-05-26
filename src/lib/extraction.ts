import Anthropic from "@anthropic-ai/sdk";
import { extractionSchema, type ExtractionResult } from "@/lib/schemas";
import { detectProofRequirement, detectNoProofAllowed, extractNoProofLimit } from "@/lib/proof";

/**
 * LLM extraction (plan Phase 5). Runs the verbatim Phase-5 prompt over the text of
 * a pasted settlement page, validates the JSON against `extractionSchema`, and
 * returns it with a confidence score. On any validation/parse failure we mark the
 * result for manual review rather than fabricating fields.
 *
 * This is the ONLY place that calls the Anthropic API; it is invoked only from the
 * admin extract route. The rest of the app works without ANTHROPIC_API_KEY.
 */

// Phase 5 system prompt — used verbatim.
export const EXTRACTION_SYSTEM_PROMPT =
  "You are extracting structured information from an official class-action settlement or government refund page. Return JSON only. Do not guess. If a field is missing, return null. Determine whether proof is required only from explicit language in the source. Determine whether no-proof claims are allowed only if the source states that claims may be submitted without proof, or if the claim form allows no proof while limiting payout. Extract all deadlines exactly. Include short evidence snippets for each extracted field.";

const JSON_SCHEMA_HINT = `Return ONLY a JSON object with exactly these keys:
{"title","defendant_company","brands":[],"administrator","case_name","case_number","official_website_url","claim_form_url","status","claim_deadline","exclusion_deadline","objection_deadline","final_approval_hearing","proof_required","no_proof_allowed":false,"no_proof_limit","eligibility_summary","claim_period_start","claim_period_end","covered_locations":[],"payout_estimate_min","payout_estimate_max","payout_notes","required_documents":[],"payment_methods":[],"source_evidence":{"deadline","proof_required","eligibility","payout"},"confidence_score":0}`;

/** Strip tags/scripts/styles to plain text and cap length for the prompt. */
export function htmlToText(html: string, maxChars = 24000): string {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
  return text.slice(0, maxChars);
}

export interface ExtractionOutcome {
  ok: boolean;
  data: ExtractionResult | null;
  confidence: number;
  manualReview: boolean;
  error?: string;
}

const MANUAL_REVIEW_THRESHOLD = 70;

export async function extractSettlement(
  url: string,
  html: string
): Promise<ExtractionOutcome> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      data: null,
      confidence: 0,
      manualReview: true,
      error: "ANTHROPIC_API_KEY is not set. Set it in .env to use the extractor.",
    };
  }

  const text = htmlToText(html);
  const client = new Anthropic({ apiKey });

  let raw: string;
  try {
    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2000,
      system: [
        // Cache the static instruction block across repeated extractions.
        { type: "text", text: EXTRACTION_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
        { type: "text", text: JSON_SCHEMA_HINT },
      ],
      messages: [
        {
          role: "user",
          content: `Source URL: ${url}\n\nPage content:\n"""\n${text}\n"""`,
        },
      ],
    });
    raw = message.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
  } catch (err) {
    return {
      ok: false,
      data: null,
      confidence: 0,
      manualReview: true,
      error: `LLM request failed: ${(err as Error).message}`,
    };
  }

  return parseExtraction(raw, url);
}

/** Pure: parse + validate model output. Exposed for unit testing without the API. */
export function parseExtraction(raw: string, url?: string): ExtractionOutcome {
  const jsonStr = extractJsonBlock(raw);
  if (!jsonStr) {
    return { ok: false, data: null, confidence: 0, manualReview: true, error: "No JSON found in model output." };
  }

  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(jsonStr);
  } catch {
    return { ok: false, data: null, confidence: 0, manualReview: true, error: "Model output was not valid JSON." };
  }

  const result = extractionSchema.safeParse(parsedUnknown);
  if (!result.success) {
    return {
      ok: false,
      data: null,
      confidence: 0,
      manualReview: true,
      error: `Schema validation failed: ${result.error.issues.map((i) => i.path.join(".")).join(", ")}`,
    };
  }

  const data = result.data;

  // Cross-check the model's proof determination against our conservative detector.
  // We do NOT overwrite the model, but if they disagree we lower confidence and
  // force manual review — proof/no-proof is legally sensitive (see lib/proof.ts).
  const evidenceText = [
    data.source_evidence?.proof_required ?? "",
    data.eligibility_summary ?? "",
  ].join(" ");
  const detectorSays = detectProofRequirement(evidenceText);
  let confidence = data.confidence_score ?? 0;
  let manualReview = confidence < MANUAL_REVIEW_THRESHOLD;

  if (data.proof_required && detectorSays !== "unknown" && data.proof_required !== detectorSays) {
    confidence = Math.min(confidence, 50);
    manualReview = true;
  }
  if (url && data.official_website_url && !data.official_website_url.startsWith("http")) {
    manualReview = true;
  }
  // If the model claims no-proof but our detector finds no supporting language, flag it.
  if (data.no_proof_allowed && !detectNoProofAllowed(evidenceText) && detectorSays === "unknown") {
    manualReview = true;
  }
  void extractNoProofLimit; // available for callers mapping to settlement fields

  return { ok: true, data, confidence, manualReview };
}

/** Pull the first balanced JSON object out of arbitrary model text. */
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
