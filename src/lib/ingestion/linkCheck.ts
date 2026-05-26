import { checkUrl } from "@/lib/antiScam";
import type { LinkStatus } from "@/lib/types";

/**
 * Link verification (plan Phase 8). Confirms a URL is reachable and not suspicious.
 * Network is injected (`fetchFn`) so tests can run deterministically without hitting
 * the internet. Sends HEAD first, falls back to GET, follows redirects.
 */

const SHORTENERS = /^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|rebrand\.ly|is\.gd)$/i;

export interface LinkResult {
  url: string;
  ok: boolean;
  statusCode: number | null;
  finalUrl: string | null;
  linkStatus: LinkStatus;
  suspicionReasons: string[];
  error?: string;
}

/** Pure suspicion heuristics over a URL (and optional final/redirected URL). */
export function assessSuspicion(url: string, finalUrl?: string | null): string[] {
  const reasons: string[] = [];
  const c = checkUrl(url);
  if (!c.valid || !c.host) return ["invalid url"];
  if (!c.https) reasons.push("http only");
  if (SHORTENERS.test(c.host)) reasons.push("url shortener");
  // Redirect to an unrelated registrable domain is a soft signal.
  if (finalUrl) {
    const f = checkUrl(finalUrl);
    if (f.valid && f.host && registrable(f.host) !== registrable(c.host)) {
      reasons.push("redirects to different domain");
    }
  }
  return reasons;
}

function registrable(host: string): string {
  const parts = host.toLowerCase().split(".");
  return parts.slice(-2).join(".");
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export async function checkLink(
  url: string,
  fetchFn: FetchLike = fetch,
  timeoutMs = 10000
): Promise<LinkResult> {
  const c = checkUrl(url);
  if (!c.valid) {
    return {
      url,
      ok: false,
      statusCode: null,
      finalUrl: null,
      linkStatus: "broken",
      suspicionReasons: ["invalid url"],
      error: "invalid url",
    };
  }

  const attempt = async (method: "HEAD" | "GET"): Promise<Response> => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      return await fetchFn(url, { method, redirect: "follow", signal: ctrl.signal });
    } finally {
      clearTimeout(t);
    }
  };

  let res: Response;
  try {
    res = await attempt("HEAD");
    // Some servers reject HEAD; retry with GET on 405/501.
    if (res.status === 405 || res.status === 501) res = await attempt("GET");
  } catch {
    try {
      res = await attempt("GET");
    } catch (err) {
      return {
        url,
        ok: false,
        statusCode: null,
        finalUrl: null,
        linkStatus: "broken",
        suspicionReasons: assessSuspicion(url),
        error: (err as Error).message,
      };
    }
  }

  const finalUrl = res.url || url;
  const suspicion = assessSuspicion(url, finalUrl);
  const redirected = res.redirected || finalUrl !== url;
  const ok = res.status >= 200 && res.status < 400;

  let linkStatus: LinkStatus;
  if (suspicion.length > 0) linkStatus = "suspicious";
  else if (!ok) linkStatus = "broken";
  else if (redirected) linkStatus = "redirected";
  else linkStatus = "ok";

  return {
    url,
    ok,
    statusCode: res.status,
    finalUrl,
    linkStatus,
    suspicionReasons: suspicion,
  };
}
