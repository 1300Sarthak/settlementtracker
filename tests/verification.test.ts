import { describe, it, expect } from "vitest";
import { verifyExtraction } from "@/lib/ingestion/verification";
import { makeExtraction } from "./fixtures/extraction";

describe("verifyExtraction", () => {
  it("marks a strong official listing verified (still requires admin publish)", () => {
    const r = verifyExtraction(makeExtraction(), {
      isOfficial: true,
      fetchOk: true,
      claimLinkOk: true,
      recognizedAdmin: true,
      contentAgeDays: 0,
    });
    expect(r.verificationStatus).toBe("verified");
  });

  it("marks secondary-source-only when no official source is confirmed", () => {
    const r = verifyExtraction(makeExtraction(), {
      isOfficial: false,
      fetchOk: true,
      claimLinkOk: null,
      recognizedAdmin: false,
    });
    expect(r.verificationStatus).toBe("secondary_only");
  });

  it("rejects a scam-like page (upfront payment / sensitive info)", () => {
    const r = verifyExtraction(
      makeExtraction({
        eligibility_full_text: "Pay a $50 processing fee to receive your settlement money.",
      }),
      { isOfficial: true, fetchOk: true, claimLinkOk: true, recognizedAdmin: true }
    );
    expect(r.verificationStatus).toBe("rejected");
    expect(r.scamFlags).toContain("possible_scam");
  });

  it("sends incomplete official listings to needs_review", () => {
    const r = verifyExtraction(makeExtraction({ claim_deadline: null }), {
      isOfficial: true,
      fetchOk: true,
      claimLinkOk: true,
      recognizedAdmin: false,
    });
    expect(r.verificationStatus).toBe("needs_review");
  });
});
