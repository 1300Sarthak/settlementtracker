import type { SettlementLike } from "@/lib/types";

/**
 * Normalize a date-ish value to a Date (UTC) or null. Accepts Date objects,
 * ISO strings, and a few common human formats found on settlement pages
 * ("July 6, 2026", "7/6/2026", "2026-07-06"). Returns null when unparseable —
 * we never guess a date.
 */
export function normalizeDate(value: Date | string | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  const raw = String(value).trim();

  // ISO-like (YYYY-MM-DD ...) — anchor to UTC midnight to avoid TZ drift.
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const d = new Date(`${iso[1]}-${iso[2]}-${iso[3]}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // M/D/YYYY or MM/DD/YYYY
  const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slash) {
    const [, m, d, y] = slash;
    const date = new Date(Date.UTC(+y, +m - 1, +d));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  // "Month D, YYYY" / "Mon D, YYYY"
  const parsed = Date.parse(`${raw} UTC`);
  if (!Number.isNaN(parsed)) return new Date(parsed);

  const fallback = Date.parse(raw);
  return Number.isNaN(fallback) ? null : new Date(fallback);
}

/** Days from `now` until `deadline` (negative if past). null if no/invalid date. */
export function daysUntil(
  deadline: Date | string | null | undefined,
  now: Date = new Date()
): number | null {
  const d = normalizeDate(deadline);
  if (!d) return null;
  const ms = d.getTime() - now.getTime();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

/**
 * Whether a settlement is currently open to claims. A settlement is open when
 * its status is "open"/"pending"/"unknown" AND its claim deadline has not passed.
 * A passed deadline always closes it regardless of stored status.
 */
export function isOpen(settlement: SettlementLike, now: Date = new Date()): boolean {
  if (settlement.status === "closed" || settlement.status === "paid") return false;
  const days = daysUntil(settlement.claimDeadline, now);
  if (days !== null && days < 0) return false; // deadline passed
  return true;
}

/** Effective status accounting for an elapsed deadline (does not mutate input). */
export function effectiveStatus(
  settlement: SettlementLike,
  now: Date = new Date()
): SettlementLike["status"] {
  const days = daysUntil(settlement.claimDeadline, now);
  if (days !== null && days < 0 && settlement.status !== "paid") return "closed";
  return settlement.status;
}
