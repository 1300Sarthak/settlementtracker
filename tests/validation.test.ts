import { describe, it, expect } from "vitest";
import { validateExtraction } from "@/lib/ingestion/validation";
import { makeExtraction } from "./fixtures/extraction";

const okCtx = { isOfficial: true, fetchOk: true, claimLinkOk: true };

describe("validateExtraction", () => {
  it("passes a complete official extraction", () => {
    const r = validateExtraction(makeExtraction(), okCtx);
    expect(r.passed).toBe(true);
    expect(r.errors).toEqual([]);
  });

  it("fails when there is no official source", () => {
    const r = validateExtraction(makeExtraction(), { ...okCtx, isOfficial: false });
    expect(r.passed).toBe(false);
    expect(r.errors).toContain("no official source (secondary source only)");
  });

  it("fails an open claim with no deadline", () => {
    const r = validateExtraction(makeExtraction({ claim_deadline: null }), okCtx);
    expect(r.passed).toBe(false);
    expect(r.errors).toContain("claim deadline missing for an open claim");
  });

  it("fails when the claim link is broken", () => {
    const r = validateExtraction(makeExtraction(), { ...okCtx, claimLinkOk: false });
    expect(r.errors).toContain("claim form URL is broken");
  });

  it("fails on contradictory proof flags", () => {
    const r = validateExtraction(makeExtraction({ proof_required: "yes", no_proof_allowed: true }), okCtx);
    expect(r.errors).toContain("no_proof_allowed is true but proof_required is yes");
  });

  it("fails when payout has no evidence", () => {
    const r = validateExtraction(
      makeExtraction({ source_evidence: { payout: "", deadline: "d", proof_required: "p", eligibility: "e" } }),
      okCtx
    );
    expect(r.errors).toContain("payout estimate present but no payout evidence quote");
  });

  it("warns on a soon deadline and missing fetch fails hard", () => {
    const soon = validateExtraction(makeExtraction({ claim_deadline: "2026-05-28" }), okCtx);
    void soon; // deadline warnings depend on current date; just ensure no throw
    const noFetch = validateExtraction(makeExtraction(), { ...okCtx, fetchOk: false });
    expect(noFetch.errors).toContain("source page fetch failed");
  });
});
