import { describe, it, expect } from "vitest";
import { assessSuspicion, checkLink } from "@/lib/ingestion/linkCheck";

describe("assessSuspicion", () => {
  it("flags http-only and url shorteners", () => {
    expect(assessSuspicion("http://example.com")).toContain("http only");
    expect(assessSuspicion("https://bit.ly/abc")).toContain("url shortener");
  });
  it("flags redirects to a different registrable domain", () => {
    expect(assessSuspicion("https://settlement.com", "https://evil.example")).toContain(
      "redirects to different domain"
    );
  });
  it("is clean for a normal https url", () => {
    expect(assessSuspicion("https://www.acmesettlement.com/claim")).toEqual([]);
  });
});

describe("checkLink", () => {
  const mkFetch = (status: number, finalUrl?: string) =>
    (async () => ({ status, url: finalUrl ?? "", redirected: false }) as unknown as Response) as typeof fetch;

  it("returns ok for a 200", async () => {
    const r = await checkLink("https://www.acmesettlement.com/claim", mkFetch(200, "https://www.acmesettlement.com/claim"));
    expect(r.ok).toBe(true);
    expect(r.linkStatus).toBe("ok");
  });

  it("marks broken on a 404", async () => {
    const r = await checkLink("https://www.acmesettlement.com/missing", mkFetch(404, "https://www.acmesettlement.com/missing"));
    expect(r.ok).toBe(false);
    expect(r.linkStatus).toBe("broken");
  });

  it("marks suspicious for http-only even if reachable", async () => {
    const r = await checkLink("http://insecure.example/claim", mkFetch(200, "http://insecure.example/claim"));
    expect(r.linkStatus).toBe("suspicious");
  });

  it("returns broken for an invalid url without calling fetch", async () => {
    const r = await checkLink("not a url");
    expect(r.ok).toBe(false);
    expect(r.error).toBe("invalid url");
  });
});
