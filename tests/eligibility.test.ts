import { describe, it, expect } from "vitest";
import { scoreEligibility, evaluateWizard, labelFor } from "@/lib/eligibility";
import { proofRequiredSettlement, noProofSettlement, stateSpecificSettlement } from "./fixtures";

describe("labelFor", () => {
  it("maps score ranges to labels", () => {
    expect(labelFor(90)).toBe("strong");
    expect(labelFor(70)).toBe("likely");
    expect(labelFor(50)).toBe("possible");
    expect(labelFor(20)).toBe("weak");
  });
});

describe("scoreEligibility", () => {
  it("awards full score for a complete, certified, proof-backed match", () => {
    const r = scoreEligibility(
      {
        companyMatch: true,
        productMatch: true,
        transactionInPeriod: true,
        locationMatch: true,
        proofAvailable: true,
        certifiedTruthful: true,
      },
      proofRequiredSettlement
    );
    expect(r.score).toBe(100);
    expect(r.label).toBe("strong");
    expect(r.proofStatus).toBe("sufficient");
  });

  it("withholds proof points when required proof is missing", () => {
    const r = scoreEligibility(
      {
        companyMatch: true,
        productMatch: true,
        transactionInPeriod: true,
        locationMatch: true,
        proofAvailable: false,
        certifiedTruthful: true,
      },
      proofRequiredSettlement
    );
    expect(r.score).toBe(85); // 100 - 15 proof
    expect(r.proofStatus).toBe("insufficient");
    expect(r.missing.join(" ")).toMatch(/proof of purchase/i);
  });

  it("grants proof points automatically when no proof is required", () => {
    const r = scoreEligibility(
      {
        companyMatch: true,
        productMatch: true,
        transactionInPeriod: true,
        locationMatch: true,
        proofAvailable: false,
        certifiedTruthful: true,
      },
      noProofSettlement
    );
    expect(r.proofStatus).toBe("not_required");
    expect(r.score).toBe(100);
  });

  it("hard-blocks excluded users", () => {
    const r = scoreEligibility(
      {
        companyMatch: true,
        productMatch: true,
        transactionInPeriod: true,
        locationMatch: true,
        proofAvailable: true,
        certifiedTruthful: true,
        excluded: true,
      },
      noProofSettlement
    );
    expect(r.score).toBe(0);
    expect(r.label).toBe("not_eligible");
    expect(r.recommendation).toMatch(/do not file/i);
  });

  it("NEVER tells the user they should file", () => {
    for (const certified of [true, false]) {
      const r = scoreEligibility(
        {
          companyMatch: true,
          productMatch: true,
          transactionInPeriod: true,
          locationMatch: true,
          proofAvailable: true,
          certifiedTruthful: certified,
        },
        noProofSettlement
      );
      expect(r.recommendation.toLowerCase()).not.toContain("you should file");
    }
  });
});

describe("evaluateWizard", () => {
  it("scores an in-period certified purchase as strong for a no-proof settlement", () => {
    const r = evaluateWizard(
      {
        usedProductOrService: true,
        approxPurchaseDate: "2020-05-01",
        stateOfResidence: "CA",
        hasProof: false,
        certifyTruthful: true,
      },
      noProofSettlement
    );
    expect(r.label).toBe("strong");
    expect(r.noProofAllowed).toBe(true);
  });

  it("marks out-of-period purchases as missing the period requirement", () => {
    const r = evaluateWizard(
      {
        usedProductOrService: true,
        approxPurchaseDate: "2010-01-01",
        stateOfResidence: "IL",
        hasProof: true,
        certifyTruthful: true,
      },
      stateSpecificSettlement
    );
    expect(r.missing.join(" ")).toMatch(/claim period/i);
  });

  it("respects state restrictions", () => {
    const inState = evaluateWizard(
      {
        usedProductOrService: true,
        approxPurchaseDate: "2019-01-01",
        stateOfResidence: "IL",
        hasProof: false,
        certifyTruthful: true,
      },
      stateSpecificSettlement
    );
    const outState = evaluateWizard(
      {
        usedProductOrService: true,
        approxPurchaseDate: "2019-01-01",
        stateOfResidence: "CA",
        hasProof: false,
        certifyTruthful: true,
      },
      stateSpecificSettlement
    );
    expect(inState.score).toBeGreaterThan(outState.score);
  });
});
