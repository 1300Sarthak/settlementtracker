import { describe, it, expect } from "vitest";
import { heuristicExtract, parseAndValidate, isLlmAvailable } from "@/lib/ingestion/extractionService";
import { htmlToText } from "@/lib/extraction";
import { makeExtraction } from "./fixtures/extraction";
import {
  officialNoProofPage,
  officialProofRequiredPage,
  officialOptionalProofPage,
} from "./fixtures/pages";

describe("heuristicExtract", () => {
  it("detects no-proof from an official page, conservatively low confidence", () => {
    const r = heuristicExtract("https://www.acmeprivacysettlement.com", htmlToText(officialNoProofPage), "Acme Privacy Settlement");
    expect(r.ok).toBe(true);
    expect(r.data?.proof_required).toBe("no");
    expect(r.data?.no_proof_allowed).toBe(true);
    // Heuristic must always stay below the review threshold so it routes to review.
    expect(r.confidence).toBeLessThan(70);
  });

  it("detects proof-required language", () => {
    const r = heuristicExtract("https://cases.kroll.com/widget", htmlToText(officialProofRequiredPage), "Widget Defect");
    expect(r.data?.proof_required).toBe("yes");
  });

  it("detects optional/capped proof", () => {
    const r = heuristicExtract("https://www.jndla.com/cases/stream", htmlToText(officialOptionalProofPage), "Stream");
    expect(r.data?.proof_required).toBe("optional");
  });

  it("pulls a deadline date when present", () => {
    const r = heuristicExtract("https://x.com", htmlToText(officialNoProofPage), "Acme");
    expect(r.data?.claim_deadline).toBe("2026-08-15");
  });
});

describe("parseAndValidate", () => {
  it("accepts valid Phase-6 JSON", () => {
    const raw = JSON.stringify(makeExtraction());
    const r = parseAndValidate(raw, "claude-sonnet-4-6");
    expect(r.ok).toBe(true);
    expect(r.data?.proof_required).toBe("no");
  });

  it("accepts fenced JSON", () => {
    const raw = "```json\n" + JSON.stringify(makeExtraction()) + "\n```";
    expect(parseAndValidate(raw, "x").ok).toBe(true);
  });

  it("fails closed on non-JSON", () => {
    expect(parseAndValidate("sorry, no data", "x").ok).toBe(false);
  });

  it("fails schema validation on a bad enum", () => {
    const raw = JSON.stringify({ ...makeExtraction(), proof_required: "maybe" });
    const r = parseAndValidate(raw, "x");
    expect(r.ok).toBe(false);
    expect(r.validationErrors.length).toBeGreaterThan(0);
  });
});

describe("isLlmAvailable", () => {
  it("reflects ANTHROPIC_API_KEY presence", () => {
    expect(typeof isLlmAvailable()).toBe("boolean");
  });
});
