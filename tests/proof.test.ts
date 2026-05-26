import { describe, it, expect } from "vitest";
import {
  detectProofRequirement,
  detectNoProofAllowed,
  extractNoProofLimit,
} from "@/lib/proof";

describe("detectProofRequirement", () => {
  it("detects explicit no-proof language", () => {
    expect(detectProofRequirement("No proof of purchase is required to file a claim.")).toBe("no");
    expect(detectProofRequirement("Proof of purchase is not required.")).toBe("no");
  });

  it("detects explicit proof-required language", () => {
    expect(detectProofRequirement("Proof of purchase is required for all claims.")).toBe("yes");
    expect(detectProofRequirement("Claimants must submit a receipt with the claim form.")).toBe(
      "yes"
    );
  });

  it("detects optional/capped no-proof path", () => {
    expect(
      detectProofRequirement("You may claim up to $20 without proof of purchase.")
    ).toBe("optional");
    expect(
      detectProofRequirement(
        "No proof is required for the basic payment, but with proof of purchase you may receive more."
      )
    ).toBe("optional");
  });

  it("returns unknown when the source is silent or ambiguous (conservative)", () => {
    expect(detectProofRequirement("Consumers who bought the product may be eligible.")).toBe(
      "unknown"
    );
    expect(detectProofRequirement("")).toBe("unknown");
    expect(detectProofRequirement(null)).toBe("unknown");
  });
});

describe("detectNoProofAllowed", () => {
  it("is true only when a no-proof path is explicit", () => {
    expect(detectNoProofAllowed("No proof of purchase is required.")).toBe(true);
    expect(detectNoProofAllowed("Up to $25 without proof of purchase.")).toBe(true);
    expect(detectNoProofAllowed("Proof of purchase is required.")).toBe(false);
    expect(detectNoProofAllowed("Eligible consumers may file.")).toBe(false);
  });
});

describe("extractNoProofLimit", () => {
  it("pulls a stated cap", () => {
    expect(extractNoProofLimit("You may claim up to $25.00 without proof.")).toBe("$25.00");
    expect(extractNoProofLimit("Payments capped at $10 for no-proof claims.")).toBe("$10");
    expect(extractNoProofLimit("No cap stated here.")).toBeNull();
  });
});
