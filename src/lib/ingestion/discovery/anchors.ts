/**
 * Dependency-free anchor extraction for discovery scrapers. Pulls {href, text}
 * pairs from raw HTML and resolves relative URLs against a base. Intentionally
 * simple — discovery only needs links + labels, and any parse failure is non-fatal.
 */
export interface Anchor {
  href: string;
  text: string;
}

export function parseAnchors(html: string, baseUrl: string): Anchor[] {
  const out: Anchor[] = [];
  const re = /<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const rawHref = m[1].trim();
    if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("javascript:"))
      continue;
    let href: string;
    try {
      href = new URL(rawHref, baseUrl).toString();
    } catch {
      continue;
    }
    const text = stripTags(m[2]).replace(/\s+/g, " ").trim();
    if (text) out.push({ href, text });
  }
  return out;
}

function stripTags(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#\d+;/g, " ");
}

/** Dedupe anchors by href, keeping the first (usually most descriptive) label. */
export function dedupeAnchors(anchors: Anchor[]): Anchor[] {
  const seen = new Set<string>();
  const out: Anchor[] = [];
  for (const a of anchors) {
    if (seen.has(a.href)) continue;
    seen.add(a.href);
    out.push(a);
  }
  return out;
}
