import { describe, it, expect } from "vitest";
import { checkUrl, scanSettlement } from "@/lib/antiScam";
import { noProofSettlement, missingDeadlineSettlement } from "./fixtures";

describe("checkUrl", () => {
  it("recognizes known administrator and government domains", () => {
    expect(checkUrl("https://www.kroll.com/acme").knownAdministrator).toBe(true);
    expect(checkUrl("https://epiqglobal.com/x").knownAdministrator).toBe(true);
    expect(checkUrl("https://oag.ca.gov/refund").government).toBe(true);
  });

  it("flags non-https and invalid urls", () => {
    expect(checkUrl("http://example.com").https).toBe(false);
    expect(checkUrl("not a url").valid).toBe(false);
  });
});

describe("scanSettlement", () => {
  it("a verified, admin-linked, multi-source settlement is clean of escalation flags", () => {
    const flags = scanSettlement(noProofSettlement);
    expect(flags).not.toContain("needs_manual_review");
    expect(flags).not.toContain("unknown_administrator_domain");
    expect(flags).not.toContain("possible_scam");
  });

  it("flags unverified single-source settlements for manual review", () => {
    const flags = scanSettlement(missingDeadlineSettlement);
    expect(flags).toContain("needs_manual_review");
    expect(flags).toContain("single_source");
  });

  it("escalates to possible_scam when payment is requested upfront", () => {
    const flags = scanSettlement({
      ...noProofSettlement,
      eligibilityFullText: "Pay a $50 processing fee to receive your settlement money.",
    });
    expect(flags).toContain("asks_for_payment_upfront");
    expect(flags).toContain("possible_scam");
    expect(flags).toContain("do_not_use");
  });

  it("flags requests for sensitive info", () => {
    const flags = scanSettlement({
      ...noProofSettlement,
      eligibilityFullText: "Provide your full social security number to verify identity.",
    });
    expect(flags).toContain("requests_sensitive_info");
  });
});
