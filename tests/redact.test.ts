import { describe, it, expect } from "vitest";
import { redactSensitive, isForbiddenField, redactRecord } from "@/lib/redact";

describe("redactSensitive", () => {
  it("masks card numbers keeping last 4", () => {
    expect(redactSensitive("Card 4111 1111 1111 1234 charged")).toContain("****1234");
    expect(redactSensitive("Card 4111-1111-1111-1234")).toContain("****1234");
  });

  it("redacts SSNs entirely", () => {
    expect(redactSensitive("SSN 123-45-6789")).toContain("[redacted-ssn]");
    expect(redactSensitive("SSN 123-45-6789")).not.toContain("6789");
  });

  it("leaves ordinary text untouched", () => {
    expect(redactSensitive("Amazon order for Tom's toothpaste $5.99")).toBe(
      "Amazon order for Tom's toothpaste $5.99"
    );
  });
});

describe("isForbiddenField / redactRecord", () => {
  it("identifies forbidden field names", () => {
    expect(isForbiddenField("SSN")).toBe(true);
    expect(isForbiddenField("card number")).toBe(true);
    expect(isForbiddenField("merchant")).toBe(false);
  });

  it("removes forbidden columns and redacts the rest", () => {
    const out = redactRecord({ merchant: "Acme", ssn: "123-45-6789", note: "card 4111111111111234" });
    expect(out.ssn).toBe("[removed]");
    expect(out.note).toContain("****1234");
    expect(out.merchant).toBe("Acme");
  });
});
