import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { htmlToText } from "@/lib/extraction";

/**
 * Safe page fetch (plan Phase 4 §2). Fetches a URL with a timeout + a real
 * User-Agent, follows redirects, records the final URL + HTTP status, extracts
 * readable text, and computes a content hash (to detect source changes on
 * re-verification). Network is injected for tests. Per-host rate limiting prevents
 * hammering a source during discovery crawls.
 */

const UA =
  "SettlementFinderBot/1.0 (+https://settlementfinder.example; ingestion; respects-robots)";

const SNAPSHOT_DIR = path.join(process.cwd(), "data", "snapshots");

export interface FetchResult {
  ok: boolean;
  url: string;
  finalUrl: string | null;
  httpStatus: number | null;
  html: string | null;
  text: string | null;
  contentHash: string | null;
  error?: string;
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

// Simple per-host rate limiter: ensure >= minIntervalMs between requests to a host.
const lastHit = new Map<string, number>();
async function rateLimit(host: string, minIntervalMs: number) {
  const prev = lastHit.get(host) ?? 0;
  const wait = prev + minIntervalMs - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastHit.set(host, Date.now());
}

export function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export async function fetchSource(
  url: string,
  opts: { fetchFn?: FetchLike; timeoutMs?: number; minIntervalMs?: number } = {}
): Promise<FetchResult> {
  const { fetchFn = fetch, timeoutMs = 15000, minIntervalMs = 1500 } = opts;
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return { ok: false, url, finalUrl: null, httpStatus: null, html: null, text: null, contentHash: null, error: "invalid url" };
  }

  await rateLimit(host, minIntervalMs);

  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, {
      method: "GET",
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
    });
    const html = await res.text();
    return {
      ok: res.status >= 200 && res.status < 400,
      url,
      finalUrl: res.url || url,
      httpStatus: res.status,
      html,
      text: htmlToText(html),
      contentHash: sha256(html),
    };
  } catch (err) {
    return {
      ok: false,
      url,
      finalUrl: null,
      httpStatus: null,
      html: null,
      text: null,
      contentHash: null,
      error: (err as Error).message,
    };
  } finally {
    clearTimeout(t);
  }
}

/** Persist a raw HTML snapshot for auditability; returns the relative path. */
export async function writeSnapshot(contentHash: string, html: string): Promise<string> {
  await mkdir(SNAPSHOT_DIR, { recursive: true });
  const rel = path.join("data", "snapshots", `${contentHash}.html`);
  await writeFile(path.join(process.cwd(), rel), html, "utf8");
  return rel;
}
