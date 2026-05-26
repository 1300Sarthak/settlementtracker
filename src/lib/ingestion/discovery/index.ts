import { fetchSource } from "@/lib/ingestion/fetchService";
import { parseAnchors, dedupeAnchors } from "@/lib/ingestion/discovery/anchors";

/**
 * Discovery scrapers (plan Phase 9). Find CANDIDATE settlements from trusted listing
 * pages. Government sources (FTC, CFPB) link directly to official case pages, so
 * their candidates carry a `possible_official_url`. Secondary databases (Top Class
 * Actions, ClassAction.org, Consumer Action) are DISCOVERY-ONLY: they help us find
 * settlements, but `possible_official_url` is left empty — an admin/pipeline must
 * locate and verify the official source before anything is published.
 *
 * All adapters are defensive: any fetch/parse error yields an empty candidate list
 * rather than throwing, so a flaky source never breaks ingestion.
 */

export interface DiscoveryCandidate {
  candidate_title: string;
  discovery_url: string;
  possible_official_url: string;
  source_name: string;
  category: string;
  discovered_deadline: string;
  requires_official_verification: true;
}

type FetchLike = typeof fetch;

interface ListingConfig {
  key: string;
  sourceName: string;
  category: string;
  listingUrl: string;
  /** A candidate link's href must contain one of these path fragments. */
  hrefIncludes: string[];
  /** Government listings link straight to official case pages. */
  official: boolean;
  /** Minimum anchor text length to count as a real title. */
  minTextLen?: number;
  max?: number;
}

const SOURCES: ListingConfig[] = [
  {
    key: "ftc",
    sourceName: "FTC Refunds",
    category: "Government Refund",
    listingUrl: "https://www.ftc.gov/enforcement/refunds",
    hrefIncludes: ["/enforcement/refunds/"],
    official: true,
  },
  {
    key: "cfpb",
    sourceName: "CFPB Payments to Harmed Consumers",
    category: "Government Refund",
    listingUrl: "https://www.consumerfinance.gov/enforcement/payments-harmed-consumers/",
    hrefIncludes: ["/enforcement/payments-harmed-consumers/", "/enforcement/actions/"],
    official: true,
  },
  {
    key: "consumerAction",
    sourceName: "Consumer Action class action database",
    category: "Class Action",
    listingUrl: "https://www.consumer-action.org/lawsuits",
    hrefIncludes: ["/lawsuits/", "settlement"],
    official: false,
  },
  {
    key: "topClassActions",
    sourceName: "Top Class Actions (discovery only)",
    category: "Class Action",
    listingUrl: "https://topclassactions.com/lawsuit-settlements/open-lawsuit-settlements/",
    hrefIncludes: ["/lawsuit-settlements/"],
    official: false,
  },
  {
    key: "classActionOrg",
    sourceName: "ClassAction.org (discovery only)",
    category: "Class Action",
    listingUrl: "https://www.classaction.org/open-lawsuit-settlements",
    hrefIncludes: ["/settlements/", "/open-lawsuit-settlements"],
    official: false,
  },
];

async function discoverListing(cfg: ListingConfig, fetchFn: FetchLike): Promise<DiscoveryCandidate[]> {
  try {
    const res = await fetchSource(cfg.listingUrl, { fetchFn });
    if (!res.ok || !res.html) return [];
    const minLen = cfg.minTextLen ?? 8;
    const anchors = dedupeAnchors(parseAnchors(res.html, cfg.listingUrl)).filter(
      (a) =>
        a.text.length >= minLen &&
        a.href !== cfg.listingUrl &&
        cfg.hrefIncludes.some((frag) => a.href.toLowerCase().includes(frag.toLowerCase()))
    );
    return anchors.slice(0, cfg.max ?? 25).map((a) => ({
      candidate_title: a.text,
      discovery_url: cfg.listingUrl,
      possible_official_url: cfg.official ? a.href : "",
      source_name: cfg.sourceName,
      category: cfg.category,
      discovered_deadline: "",
      requires_official_verification: true,
    }));
  } catch {
    return [];
  }
}

export function discoverySources(): string[] {
  return SOURCES.map((s) => s.key);
}

/** Run one discovery source by key, or all sources when key is empty/"all". */
export async function runDiscovery(sourceKey: string, fetchFn: FetchLike = fetch): Promise<DiscoveryCandidate[]> {
  const targets = !sourceKey || sourceKey === "all" ? SOURCES : SOURCES.filter((s) => s.key === sourceKey);
  const results = await Promise.all(targets.map((cfg) => discoverListing(cfg, fetchFn)));
  return results.flat();
}
