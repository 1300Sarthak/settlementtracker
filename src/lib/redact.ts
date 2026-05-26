/**
 * Privacy redaction (plan Phase 13). Before persisting any user-supplied text
 * (CSV cells, manual notes, extracted receipt text) we strip data we must never
 * store: card-like numbers and SSNs. This runs on every UserEvidence write.
 */

// 13-19 digit runs (optionally space/dash separated) — covers card PANs.
const CARD_NUMBER = /\b(?:\d[ -]?){13,19}\b/g;
// US SSN formats.
const SSN = /\b\d{3}-\d{2}-\d{4}\b/g;

export function redactSensitive(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(SSN, "[redacted-ssn]")
    .replace(CARD_NUMBER, (m) => {
      const digits = m.replace(/\D/g, "");
      // Keep last 4 for human reference; never store the full number.
      return digits.length >= 13 ? `****${digits.slice(-4)}` : m;
    });
}

/** True if a field name looks like something we must never accept/store. */
export function isForbiddenField(name: string): boolean {
  return /ssn|social\s*security|full\s*card|cvv|card\s*number|pin\b|password/i.test(name);
}

/** Redact every string value in a shallow record. */
export function redactRecord(record: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(record)) {
    out[k] = isForbiddenField(k) ? "[removed]" : redactSensitive(v);
  }
  return out;
}
