import { redactSensitive } from "@/lib/redact";
import type { EvidenceLike } from "@/lib/types";
import { normalizeDate } from "@/lib/dates";

/**
 * Minimal RFC-4180-ish CSV parser (handles quoted fields, embedded commas,
 * escaped quotes, and CRLF). Used to import order/transaction history into
 * structured UserEvidence. We avoid a heavy dependency for this small need.
 */
export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const records: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;

  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    records.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      pushField();
    } else if (c === "\n") {
      pushRow();
    } else if (c === "\r") {
      // swallow; handled by \n
    } else {
      field += c;
    }
  }
  // flush trailing field/row
  if (field.length > 0 || row.length > 0) pushRow();

  const nonEmpty = records.filter((r) => r.some((c) => c.trim() !== ""));
  if (nonEmpty.length === 0) return { headers: [], rows: [] };

  const headers = nonEmpty[0].map((h) => h.trim());
  const rows = nonEmpty.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = (r[idx] ?? "").trim();
    });
    return obj;
  });
  return { headers, rows };
}

// Common column-name synonyms across Amazon/bank/Instacart exports.
const COLUMN_MAP: Record<keyof EvidenceLike, string[]> = {
  merchant: ["merchant", "seller", "vendor", "payee", "description", "store", "name"],
  brand: ["brand", "manufacturer"],
  product: ["product", "item", "title", "product name", "description"],
  transactionDate: ["date", "transaction date", "order date", "purchase date", "posted date"],
  amount: ["amount", "total", "price", "item total", "charge"],
  evidenceType: ["type", "source"],
};

function pick(row: Record<string, string>, keys: string[]): string | undefined {
  const lowerEntries = Object.entries(row).map(([k, v]) => [k.toLowerCase(), v] as const);
  for (const key of keys) {
    const found = lowerEntries.find(([k]) => k === key);
    if (found && found[1]) return found[1];
  }
  return undefined;
}

/** Map parsed CSV rows to redacted, structured evidence. */
export function csvRowsToEvidence(
  rows: Record<string, string>[],
  evidenceTypeDefault = "order history"
): EvidenceLike[] {
  return rows
    .map((row) => {
      const merchant = pick(row, COLUMN_MAP.merchant);
      const product = pick(row, COLUMN_MAP.product);
      const rawDate = pick(row, COLUMN_MAP.transactionDate);
      const rawAmount = pick(row, COLUMN_MAP.amount);
      const amountNum = rawAmount ? Number(rawAmount.replace(/[^0-9.\-]/g, "")) : undefined;

      const evidence: EvidenceLike = {
        merchant: merchant ? redactSensitive(merchant) : null,
        brand: pick(row, COLUMN_MAP.brand) ?? null,
        product: product ? redactSensitive(product) : null,
        transactionDate: normalizeDate(rawDate),
        amount: amountNum !== undefined && !Number.isNaN(amountNum) ? amountNum : null,
        evidenceType: pick(row, COLUMN_MAP.evidenceType) ?? evidenceTypeDefault,
      };
      return evidence;
    })
    .filter((e) => e.merchant || e.product); // drop empty rows
}
