import { describe, it, expect } from "vitest";
import { matchEvidenceToSettlements, normalizeName } from "@/lib/matching";
import type { EvidenceLike } from "@/lib/types";
import { allSettlements, aliases } from "./fixtures";

describe("normalizeName", () => {
  it("strips corporate suffixes and punctuation", () => {
    expect(normalizeName("Colgate-Palmolive Company")).toBe("colgate palmolive");
    expect(normalizeName("StreamCo Inc.")).toBe("streamco");
    expect(normalizeName("Acme Corp")).toBe("acme");
  });
});

describe("matchEvidenceToSettlements", () => {
  it("matches a subsidiary brand to the parent company via aliases", () => {
    const evidence: EvidenceLike[] = [
      {
        merchant: "Tom's of Maine",
        product: "Toothpaste",
        transactionDate: "2020-03-01",
        evidenceType: "order history",
      },
    ];
    const matches = matchEvidenceToSettlements(evidence, allSettlements, aliases);
    const colgate = matches.find((m) => m.settlement.id === "s-noproof");
    expect(colgate).toBeDefined();
    expect(colgate!.signals.companyMatch).toBe(true);
  });

  it("matches one of several brands in a multi-brand settlement", () => {
    const evidence: EvidenceLike[] = [
      { merchant: "PureJuice", transactionDate: "2022-01-01", evidenceType: "receipt" },
    ];
    const matches = matchEvidenceToSettlements(evidence, allSettlements, aliases);
    const gf = matches.find((m) => m.settlement.id === "s-multibrand");
    expect(gf).toBeDefined();
    expect(gf!.signals.transactionInPeriod).toBe(true);
  });

  it("flags transaction date outside the claim period", () => {
    const evidence: EvidenceLike[] = [
      { merchant: "StreamCo", transactionDate: "2010-01-01", evidenceType: "bank statement" },
    ];
    const matches = matchEvidenceToSettlements(evidence, allSettlements, aliases);
    const stream = matches.find((m) => m.settlement.id === "s-optional");
    expect(stream).toBeDefined();
    expect(stream!.signals.transactionInPeriod).toBe(false);
  });

  it("does not certify on the user's behalf (no 5-point cert)", () => {
    const evidence: EvidenceLike[] = [
      { merchant: "Acme Corp", transactionDate: "2021-01-01", evidenceType: "receipt" },
    ];
    const matches = matchEvidenceToSettlements(evidence, allSettlements, aliases);
    const acme = matches.find((m) => m.settlement.id === "s-proof")!;
    // company(25)+product?(0, no product)+date(25)+location nationwide(10)+proof receipt(15) = 75, no cert.
    expect(acme.eligibility.reasons.join(" ")).not.toMatch(/certified/i);
  });

  it("returns no match when nothing relates", () => {
    const evidence: EvidenceLike[] = [
      { merchant: "Completely Unrelated Store", transactionDate: "2021-01-01" },
    ];
    const matches = matchEvidenceToSettlements(evidence, allSettlements, aliases);
    expect(matches.length).toBe(0);
  });

  it("sorts strongest matches first", () => {
    const evidence: EvidenceLike[] = [
      { merchant: "Tom's of Maine", transactionDate: "2020-03-01", evidenceType: "receipt" },
      { merchant: "StreamCo", transactionDate: "2010-01-01" },
    ];
    const matches = matchEvidenceToSettlements(evidence, allSettlements, aliases);
    for (let i = 1; i < matches.length; i++) {
      expect(matches[i - 1].eligibility.score).toBeGreaterThanOrEqual(matches[i].eligibility.score);
    }
  });
});
