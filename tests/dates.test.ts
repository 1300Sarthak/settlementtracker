import { describe, it, expect } from "vitest";
import { normalizeDate, daysUntil, isOpen, effectiveStatus } from "@/lib/dates";
import {
  NOW,
  proofRequiredSettlement,
  expiredSettlement,
  missingDeadlineSettlement,
  allSettlements,
} from "./fixtures";

describe("normalizeDate", () => {
  it("parses ISO, US slash, and human formats to the same UTC day", () => {
    const iso = normalizeDate("2026-07-06");
    const slash = normalizeDate("7/6/2026");
    const human = normalizeDate("July 6, 2026");
    expect(iso?.toISOString().slice(0, 10)).toBe("2026-07-06");
    expect(slash?.toISOString().slice(0, 10)).toBe("2026-07-06");
    expect(human?.toISOString().slice(0, 10)).toBe("2026-07-06");
  });

  it("returns null for missing or unparseable values", () => {
    expect(normalizeDate(null)).toBeNull();
    expect(normalizeDate("")).toBeNull();
    expect(normalizeDate("not a date")).toBeNull();
  });
});

describe("daysUntil", () => {
  it("computes positive days for future and negative for past", () => {
    expect(daysUntil("2026-06-01", NOW)).toBe(7);
    expect(daysUntil("2025-01-01", NOW)).toBeLessThan(0);
    expect(daysUntil(null, NOW)).toBeNull();
  });
});

describe("isOpen / effectiveStatus", () => {
  it("treats a passed deadline as closed regardless of stored status", () => {
    expect(expiredSettlement.status).toBe("open");
    expect(isOpen(expiredSettlement, NOW)).toBe(false);
    expect(effectiveStatus(expiredSettlement, NOW)).toBe("closed");
  });

  it("keeps future-deadline settlements open", () => {
    expect(isOpen(proofRequiredSettlement, NOW)).toBe(true);
  });

  it("treats missing-deadline pending settlements as open", () => {
    expect(isOpen(missingDeadlineSettlement, NOW)).toBe(true);
  });
});

describe("closed settlement filtering", () => {
  it("filters out expired settlements from the open set", () => {
    const open = allSettlements.filter((s) => isOpen(s, NOW));
    expect(open.find((s) => s.id === "s-expired")).toBeUndefined();
    expect(open.length).toBe(allSettlements.length - 1);
  });
});
