import { describe, it, expect } from "vitest";
import { classifySource, DISCOVERY_DOMAINS } from "@/lib/ingestion/officialSource";
import { officialNoProofPage, secondaryDiscoveryPage } from "./fixtures/pages";

describe("classifySource", () => {
  it("treats .gov as official government source", () => {
    const r = classifySource({ url: "https://www.ftc.gov/enforcement/refunds/acme" });
    expect(r.isOfficial).toBe(true);
    expect(r.sourceType).toBe("government");
  });

  it("treats recognized administrator domains as official", () => {
    const r = classifySource({ url: "https://cases.kroll.com/widget/claim" });
    expect(r.isOfficial).toBe(true);
    expect(["claim_form", "admin_page"]).toContain(r.sourceType);
  });

  it("rejects known discovery/blog domains as non-official", () => {
    for (const d of ["https://topclassactions.com/x", "https://www.classaction.org/y"]) {
      const r = classifySource({ url: d });
      expect(r.isOfficial).toBe(false);
      expect(r.sourceType).toBe("discovery");
    }
    expect(DISCOVERY_DOMAINS).toContain("topclassactions.com");
  });

  it("recognizes an official settlement site by name match + content signals", () => {
    const r = classifySource({
      url: "https://www.acmeprivacysettlement.com",
      text: officialNoProofPage,
      settlementName: "Acme Privacy Settlement",
    });
    expect(r.isOfficial).toBe(true);
  });

  it("does not mark a secondary blog page official even with settlement language", () => {
    const r = classifySource({
      url: "https://randomblog.example/post",
      text: secondaryDiscoveryPage,
      settlementName: "Some Settlement",
    });
    expect(r.isOfficial).toBe(false);
  });
});
