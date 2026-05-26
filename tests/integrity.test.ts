import { describe, it, expect } from "vitest";
import { checkPublicEligibility, isPubliclyVisible, listingLabel } from "@/lib/ingestion/integrity";
import type { IntegrityInput } from "@/lib/ingestion/integrity";

const base: IntegrityInput = {
  status: "open",
  claimDeadline: "2026-12-01",
  claimFormUrl: "https://cases.kroll.com/x/claim",
  officialWebsiteUrl: "https://x-settlement.com",
  verificationStatus: "verified",
  isPublic: true,
  isTestData: false,
  lastVerifiedAt: "2026-05-20",
};

describe("checkPublicEligibility", () => {
  it("passes for a fully-verified public open listing", () => {
    expect(checkPublicEligibility(base).ok).toBe(true);
    expect(isPubliclyVisible(base)).toBe(true);
  });

  it("blocks unverified listings", () => {
    const r = checkPublicEligibility({ ...base, verificationStatus: "needs_review" });
    expect(r.ok).toBe(false);
    expect(r.reasons).toContain("not verified");
  });

  it("blocks test data", () => {
    expect(checkPublicEligibility({ ...base, isTestData: true }).ok).toBe(false);
  });

  it("blocks listings missing an official source URL", () => {
    expect(checkPublicEligibility({ ...base, officialWebsiteUrl: null }).reasons).toContain(
      "missing official source URL"
    );
  });

  it("blocks an open claim with no deadline or no claim form", () => {
    expect(checkPublicEligibility({ ...base, claimDeadline: null }).reasons).toContain(
      "open claim with no deadline"
    );
    expect(checkPublicEligibility({ ...base, claimFormUrl: null }).reasons).toContain(
      "open claim with no claim form URL"
    );
  });

  it("requires isPublic + lastVerifiedAt", () => {
    expect(checkPublicEligibility({ ...base, isPublic: false }).reasons).toContain("not marked public");
    expect(checkPublicEligibility({ ...base, lastVerifiedAt: null }).reasons).toContain(
      "missing last-verified timestamp"
    );
  });
});

describe("listingLabel", () => {
  const now = new Date("2026-05-25T00:00:00Z");
  it("verified → verified official source", () => {
    expect(listingLabel({ verificationStatus: "verified", status: "open", claimDeadline: "2026-12-01", isTestData: false }, now).label).toBe(
      "verified_official_source"
    );
  });
  it("test data → test data", () => {
    expect(listingLabel({ verificationStatus: "verified", status: "open", claimDeadline: "2026-12-01", isTestData: true }, now).label).toBe(
      "test_data"
    );
  });
  it("passed deadline → expired", () => {
    expect(listingLabel({ verificationStatus: "verified", status: "open", claimDeadline: "2025-01-01", isTestData: false }, now).label).toBe(
      "expired"
    );
  });
  it("secondary_only → secondary source only", () => {
    expect(listingLabel({ verificationStatus: "secondary_only", status: "pending", claimDeadline: null, isTestData: false }, now).label).toBe(
      "secondary_source_only"
    );
  });
});
