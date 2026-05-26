import { describe, it, expect } from "vitest";
import { rankSettlements } from "@/lib/ranking";
import { NOW, allSettlements } from "./fixtures";

describe("rankSettlements", () => {
  it("default ranking puts open settlements before closed/expired ones", () => {
    const ranked = rankSettlements(allSettlements, { now: NOW });
    const expiredIdx = ranked.findIndex((s) => s.id === "s-expired");
    const openIdxs = ranked
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => s.id !== "s-expired")
      .map(({ i }) => i);
    expect(Math.max(...openIdxs)).toBeLessThan(expiredIdx);
  });

  it("deadline sort orders soonest first, missing deadlines last", () => {
    const ranked = rankSettlements(allSettlements, { sort: "deadline", now: NOW });
    const deadlines = ranked.map((s) => s.claimDeadline);
    expect(ranked[ranked.length - 1].id).toBe("s-nodeadline"); // null deadline last
    expect(deadlines[0]).toBe("2025-01-01"); // expired but earliest date under pure deadline sort
  });

  it("highest-payout sort ranks by max payout estimate", () => {
    const ranked = rankSettlements(allSettlements, { sort: "highest-payout", now: NOW });
    expect(ranked[0].id).toBe("s-state"); // up to $400
  });

  it("no-proof sort surfaces no-proof settlements first", () => {
    const ranked = rankSettlements(allSettlements, { sort: "no-proof", now: NOW });
    const firstProofYesIdx = ranked.findIndex((s) => s.proofRequired === "yes");
    const firstNoProofIdx = ranked.findIndex(
      (s) => s.proofRequired === "no" || s.proofRequired === "optional"
    );
    expect(firstNoProofIdx).toBeLessThan(firstProofYesIdx);
  });

  it("best-match sort uses provided match scores", () => {
    const ranked = rankSettlements(allSettlements, {
      sort: "best-match",
      now: NOW,
      matchScores: { "s-unclear": 99 },
    });
    expect(ranked[0].id).toBe("s-unclear");
  });
});
