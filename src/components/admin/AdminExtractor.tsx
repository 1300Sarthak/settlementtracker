"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

// Paste-HTML extractor (plan Phase 10). Sends an official page's URL + HTML through
// the real ingest pipeline (extract → validate → verify → persist as needs_review).
// Works with or without an LLM key (heuristic fallback). Never publishes.
export function AdminExtractor() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [html, setHtml] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    ok?: boolean;
    settlementId?: string;
    verificationStatus?: string;
    confidence?: number;
    errors?: string[];
    warnings?: string[];
    error?: string;
  } | null>(null);

  async function extract() {
    setBusy(true);
    setResult(null);
    const res = await fetch("/api/admin/extract/paste-html", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, html, settlementName: name || undefined }),
    });
    setResult(await res.json().catch(() => ({ error: "Request failed" })));
    setBusy(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Paste-HTML extractor</CardTitle>
        <p className="text-sm text-muted-foreground">
          Paste an official settlement page&apos;s URL + HTML. The pipeline extracts, validates, and
          verifies it, then files it as <strong>needs review</strong>. Nothing is published until you
          publish it from the review queue.
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        <Input placeholder="https://official-settlement-site.com" value={url} onChange={(e) => setUrl(e.target.value)} />
        <Input placeholder="Settlement name (optional, helps matching)" value={name} onChange={(e) => setName(e.target.value)} />
        <Textarea
          placeholder="Paste the page HTML here"
          value={html}
          onChange={(e) => setHtml(e.target.value)}
          className="min-h-[140px] font-mono text-xs"
        />
        <Button onClick={extract} disabled={busy || !url || !html}>
          {busy ? "Extracting…" : "Extract & file for review"}
        </Button>

        {result?.error && <p className="text-sm text-danger">{result.error}</p>}
        {result?.ok && (
          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={result.verificationStatus === "verified" ? "success" : "warning"}>
                {result.verificationStatus?.replace(/_/g, " ")}
              </Badge>
              <Badge tone="neutral">confidence {result.confidence}/100</Badge>
            </div>
            {result.errors && result.errors.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-danger">Validation errors</p>
                <ul className="list-inside list-disc text-xs text-foreground/80">
                  {result.errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              </div>
            )}
            {result.warnings && result.warnings.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-warning">Warnings</p>
                <ul className="list-inside list-disc text-xs text-foreground/80">
                  {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              </div>
            )}
            <p className="text-xs text-muted-foreground">Filed for review — open the review queue to publish.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
