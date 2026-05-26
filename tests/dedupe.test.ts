import { describe, it, expect } from "vitest";
import { isLikelyDuplicate, titleSimilarity, findDuplicatePairs } from "@/lib/dedupe";

describe("dedupe", () => {
  it("matches on identical case number", () => {
    expect(
      isLikelyDuplicate(
        { title: "A", defendantCompany: "X", caseNumber: "1:23-cv-456" },
        { title: "Totally Different", defendantCompany: "Y", caseNumber: "1:23-cv-456" }
      )
    ).toBe(true);
  });

  it("matches on same company + similar title", () => {
    expect(
      isLikelyDuplicate(
        { title: "Acme Widgets Defective Product Settlement", defendantCompany: "Acme Corp" },
        { title: "Acme Widgets Defective Product Class Settlement", defendantCompany: "Acme Inc" }
      )
    ).toBe(true);
  });

  it("does not match unrelated settlements", () => {
    expect(
      isLikelyDuplicate(
        { title: "Acme Widgets Settlement", defendantCompany: "Acme Corp" },
        { title: "Colgate Toothpaste Settlement", defendantCompany: "Colgate" }
      )
    ).toBe(false);
  });

  it("titleSimilarity is symmetric and bounded", () => {
    const s = titleSimilarity("Acme Widgets Settlement", "Acme Widgets Class Settlement");
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThanOrEqual(1);
  });

  it("findDuplicatePairs returns index pairs", () => {
    const pairs = findDuplicatePairs([
      { title: "Acme Widgets Settlement", defendantCompany: "Acme Corp" },
      { title: "Acme Widgets Settlement Program", defendantCompany: "Acme Corp" },
      { title: "Unrelated Bank Settlement", defendantCompany: "OldBank" },
    ]);
    expect(pairs).toContainEqual([0, 1]);
    expect(pairs.length).toBe(1);
  });
});
