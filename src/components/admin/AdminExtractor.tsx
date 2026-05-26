"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

// Paste-HTML LLM extractor. Returns parsed JSON + confidence; a human reviews
// before anything is imported/published. Requires ANTHROPIC_API_KEY on the server.
export function AdminExtractor() {
  const [url, setUrl] = useState("");
  const [html, setHtml] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    confidence?: number;
    manualReview?: boolean;
    data?: unknown;
    error?: string;
  } | null>(null);

  async function extract() {
    setBusy(true);
    setResult(null);
    const res = await fetch("/api/admin/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, html }),
    });
    setResult(await res.json().catch(() => ({ error: "Request failed" })));
    setBusy(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Paste-HTML extractor</CardTitle>
        <p className="text-sm text-muted-foreground">
          Paste an official settlement page&apos;s URL and HTML. The extractor returns structured
          fields for review. Proof/no-proof determinations are cross-checked and low-confidence
          results are flagged for manual review.
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        <Input placeholder="https://official-settlement-site.com" value={url} onChange={(e) => setUrl(e.target.value)} />
        <Textarea
          placeholder="Paste the page HTML here"
          value={html}
          onChange={(e) => setHtml(e.target.value)}
          className="min-h-[140px] font-mono text-xs"
        />
        <Button onClick={extract} disabled={busy || !url || !html}>
          {busy ? "Extracting…" : "Extract fields"}
        </Button>

        {result?.error && <p className="text-sm text-danger">{result.error}</p>}
        {result?.data != null && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Badge tone={(result.confidence ?? 0) >= 70 ? "success" : "warning"}>
                Confidence {result.confidence}/100
              </Badge>
              {result.manualReview && <Badge tone="warning">needs manual review</Badge>}
            </div>
            <pre className="max-h-80 overflow-auto rounded-md border border-border bg-muted p-3 text-xs">
              {JSON.stringify(result.data, null, 2)}
            </pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
