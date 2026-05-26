import { describe, it, expect } from "vitest";
import { scoreListing } from "@/lib/ingestion/scoring";
import { makeExtraction } from "./fixtures/extraction";

describe("scoreListing", () => {
  it("scores a strong official listing as a verified candidate", () => {
    const r = scoreListing(makeExtraction(), {
      isOfficial: true,
      recognizedAdmin: true,
      claimLinkOk: true,
      contentAgeDays: 0,
    });
    expect(r.score).toBeGreaterThanOrEqual(85);
    expect(r.band).toBe("verified_candidate");
  });

  it("heavily penalizes secondary-source-only listings", () => {
    const r = scoreListing(makeExtraction(), { isOfficial: false, recognizedAdmin: false, claimLinkOk: null });
    expect(r.band).toBe("do_not_publish");
    expect(r.breakdown["secondary source only"]).toBe(-50);
  });

  it("penalizes a broken claim link", () => {
    const r = scoreListing(makeExtraction(), { isOfficial: true, recognizedAdmin: true, claimLinkOk: false });
    expect(r.breakdown["broken claim link"]).toBe(-30);
  });

  it("clamps to the 0-100 range", () => {
    const r = scoreListing(makeExtraction({ source_evidence: {} }), {
      isOfficial: false,
      recognizedAdmin: false,
      claimLinkOk: false,
    });
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });
});
