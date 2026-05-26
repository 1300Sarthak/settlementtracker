import { describe, it, expect } from "vitest";
import { parseAnchors, dedupeAnchors } from "@/lib/ingestion/discovery/anchors";

describe("parseAnchors", () => {
  it("extracts absolute hrefs + text and resolves relative URLs", () => {
    const html = `<a href="/case/abc">Acme Settlement</a> <a href="https://x.com/y">Other</a>`;
    const anchors = parseAnchors(html, "https://www.ftc.gov/enforcement/refunds");
    expect(anchors).toContainEqual({ href: "https://www.ftc.gov/case/abc", text: "Acme Settlement" });
    expect(anchors.find((a) => a.href === "https://x.com/y")?.text).toBe("Other");
  });

  it("skips anchors and mailto/js links", () => {
    const html = `<a href="#top">top</a><a href="mailto:a@b.com">mail</a><a href="javascript:void(0)">x</a>`;
    expect(parseAnchors(html, "https://x.com")).toEqual([]);
  });

  it("strips nested tags from anchor text", () => {
    const html = `<a href="/c"><span>Big</span> Settlement</a>`;
    expect(parseAnchors(html, "https://x.com")[0].text).toBe("Big Settlement");
  });

  it("dedupes by href", () => {
    const anchors = [
      { href: "https://x.com/a", text: "A" },
      { href: "https://x.com/a", text: "A again" },
    ];
    expect(dedupeAnchors(anchors)).toHaveLength(1);
  });
});
