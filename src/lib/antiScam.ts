import type { SettlementLike } from "@/lib/types";

/**
 * Anti-scam validation (plan Phase 15). Heuristic checks that help a human reviewer
 * decide whether a settlement URL is trustworthy. These are signals, NOT proof — a
 * flagged page may be legitimate, and an unflagged page may still be fraudulent.
 * The admin must confirm before a settlement is marked `verified`.
 */

// Domains of real, court-appointed claims administrators and government refund sources.
// A claim/official URL on one of these is a strong positive signal.
export const KNOWN_ADMINISTRATOR_DOMAINS = [
  // Government
  "ftc.gov",
  "consumerfinance.gov", // CFPB
  "justice.gov", // DOJ
  "sec.gov",
  // Major claims administrators
  "kroll.com",
  "krollsettlement.com",
  "epiqglobal.com",
  "epiqpay.com",
  "jndla.com", // JND Legal Administration
  "angeiongroup.com",
  "cptgroup.com",
  "rustconsulting.com",
  "simpluris.com",
  "abdata.com", // A.B. Data
  "veritaglobal.com", // Verita (formerly KCC/BMC)
  "settlementservicesinc.com",
  "analyticsllc.com",
];

// State-AG and federal sites typically use .gov; treat any .gov host as trusted.
const GOV_TLD = /\.gov$/i;

const PAYMENT_UPFRONT = /(pay(ment)?\s+(a\s+)?fee|processing\s+fee|wire\s+(us\s+)?(money|funds)|gift\s+card|pay\s+to\s+(claim|receive|collect))/i;
const SENSITIVE_REQUEST = /(social\s+security|ssn|full\s+card\s+number|bank\s+login|routing\s+number\s+and\s+pin|mother'?s\s+maiden)/i;

export interface UrlCheck {
  url: string;
  valid: boolean;
  https: boolean;
  host: string | null;
  knownAdministrator: boolean;
  government: boolean;
}

export function checkUrl(url: string | null | undefined): UrlCheck {
  const base: UrlCheck = {
    url: url ?? "",
    valid: false,
    https: false,
    host: null,
    knownAdministrator: false,
    government: false,
  };
  if (!url) return base;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return base;
  }
  const host = parsed.hostname.toLowerCase();
  const knownAdministrator = KNOWN_ADMINISTRATOR_DOMAINS.some(
    (d) => host === d || host.endsWith(`.${d}`)
  );
  return {
    url,
    valid: true,
    https: parsed.protocol === "https:",
    host,
    knownAdministrator,
    government: GOV_TLD.test(host),
  };
}

/**
 * Scan a settlement and return anti-scam flags. The three escalation flags
 * `possible_scam` / `do_not_use` / `needs_manual_review` mirror the plan's vocabulary.
 */
export function scanSettlement(
  settlement: Pick<
    SettlementLike,
    | "officialWebsiteUrl"
    | "claimFormUrl"
    | "sourceUrls"
    | "eligibilitySummary"
    | "verificationStatus"
    | "sourceConfidenceScore"
    | "administrator"
  > & { eligibilityFullText?: string | null }
): string[] {
  const flags = new Set<string>();
  const urls = [settlement.officialWebsiteUrl, settlement.claimFormUrl].filter(Boolean) as string[];

  let anyTrusted = false;
  for (const u of urls) {
    const c = checkUrl(u);
    if (!c.valid) {
      flags.add("invalid_url");
      continue;
    }
    if (!c.https) flags.add("no_https");
    if (c.knownAdministrator || c.government) anyTrusted = true;
  }

  if (urls.length > 0 && !anyTrusted) {
    flags.add("unknown_administrator_domain");
  }

  // Multiple-source corroboration (Phase 15: "appears in multiple trusted sources").
  if ((settlement.sourceUrls?.length ?? 0) < 2) flags.add("single_source");

  const text = `${settlement.eligibilitySummary ?? ""} ${settlement.eligibilityFullText ?? ""}`;
  if (PAYMENT_UPFRONT.test(text)) flags.add("asks_for_payment_upfront");
  if (SENSITIVE_REQUEST.test(text)) flags.add("requests_sensitive_info");

  // Escalation flags.
  if (flags.has("asks_for_payment_upfront") || flags.has("requests_sensitive_info")) {
    flags.add("possible_scam");
    flags.add("do_not_use");
  }
  if (settlement.verificationStatus !== "verified" || (settlement.sourceConfidenceScore ?? 0) < 50) {
    flags.add("needs_manual_review");
  }

  return [...flags];
}
