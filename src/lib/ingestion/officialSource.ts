import { checkUrl, KNOWN_ADMINISTRATOR_DOMAINS } from "@/lib/antiScam";
import { normalizeName } from "@/lib/matching";
import type { SourceType } from "@/lib/types";

/**
 * Official-source detection (plan Phase 4 §3). Decides whether a fetched page is a
 * trustworthy OFFICIAL source (settlement site / claim form / administrator /
 * government / court) vs a discovery/news/blog page. Only official sources may
 * back a public claim link. Reuses lib/antiScam.checkUrl + the administrator
 * allowlist so trust signals stay in one place.
 */

// Known secondary DISCOVERY domains — useful to FIND settlements, never official.
export const DISCOVERY_DOMAINS = [
  "topclassactions.com",
  "classaction.org",
  "classactionrebates.com",
  "openclassactions.com",
  "consumer-action.org",
  "consumeraction.org",
  "reddit.com",
  "facebook.com",
  "twitter.com",
  "x.com",
  "tiktok.com",
];

const CLAIM_FORM_HINTS = /\b(file a claim|submit a claim|claim form|start( a)? claim|online claim)\b/i;
const LONG_NOTICE_HINTS = /\b(long[- ]form notice|class notice|notice of (proposed )?settlement)\b/i;
const ADMIN_HINTS = /\b(settlement administrator|claims administrator|administered by)\b/i;
const CASE_HINTS = /\b(case no\.?|civil action no\.?|case number|in re:?)\b/i;

export interface SourceClassification {
  isOfficial: boolean;
  sourceType: SourceType;
  signals: string[];
}

export interface ClassifyInput {
  url: string;
  text?: string | null;
  settlementName?: string | null;
  administrator?: string | null;
}

function hostMatchesName(host: string, name?: string | null): boolean {
  if (!name) return false;
  const tokens = normalizeName(name)
    .split(" ")
    .filter((t) => t.length >= 4);
  const h = host.toLowerCase();
  return tokens.some((t) => h.includes(t));
}

export function classifySource(input: ClassifyInput): SourceClassification {
  const { url, text } = input;
  const signals: string[] = [];
  const u = checkUrl(url);
  if (!u.valid || !u.host) {
    return { isOfficial: false, sourceType: "unknown", signals: ["invalid url"] };
  }
  const host = u.host;
  const body = text ?? "";

  // Hard non-official: known discovery/social domains.
  if (DISCOVERY_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))) {
    return { isOfficial: false, sourceType: "discovery", signals: ["discovery domain"] };
  }

  // Government sources are official.
  if (u.government) {
    signals.push("government domain");
    const sourceType: SourceType = CLAIM_FORM_HINTS.test(body) ? "claim_form" : "government";
    return { isOfficial: true, sourceType, signals };
  }

  // Recognized claims administrators are official.
  if (u.knownAdministrator) {
    signals.push("recognized administrator domain");
    const isClaim = /claim|file|submit/i.test(url) || CLAIM_FORM_HINTS.test(body);
    return { isOfficial: true, sourceType: isClaim ? "claim_form" : "admin_page", signals };
  }
  void KNOWN_ADMINISTRATOR_DOMAINS;

  // Domain matches the settlement/defendant name + page content looks like an
  // official settlement page (claim form, notice, administrator, case number).
  const nameMatch = hostMatchesName(host, input.settlementName);
  if (nameMatch) signals.push("domain matches settlement name");
  const contentSignals =
    (CLAIM_FORM_HINTS.test(body) ? 1 : 0) +
    (LONG_NOTICE_HINTS.test(body) ? 1 : 0) +
    (ADMIN_HINTS.test(body) ? 1 : 0) +
    (CASE_HINTS.test(body) ? 1 : 0);
  if (CLAIM_FORM_HINTS.test(body)) signals.push("claim form language");
  if (LONG_NOTICE_HINTS.test(body)) signals.push("long-form notice language");
  if (ADMIN_HINTS.test(body)) signals.push("administrator language");
  if (CASE_HINTS.test(body)) signals.push("case number language");

  // Official settlement website: name match + at least one settlement signal,
  // OR two+ strong content signals even without a name match.
  if ((nameMatch && contentSignals >= 1) || contentSignals >= 2) {
    const sourceType: SourceType = CLAIM_FORM_HINTS.test(body) ? "claim_form" : "official_site";
    return { isOfficial: true, sourceType, signals };
  }

  // Otherwise: not confirmed official.
  return { isOfficial: false, sourceType: "unknown", signals };
}
