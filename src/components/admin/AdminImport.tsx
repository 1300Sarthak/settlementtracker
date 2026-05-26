"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

const EXAMPLE = `{
  "settlements": [
    {
      "title": "Example Settlement",
      "defendantCompany": "Example Co.",
      "category": "Consumer Product",
      "proofRequired": "no",
      "noProofAllowed": true,
      "claimDeadline": "2026-12-31",
      "eligibilitySummary": "Consumers who purchased the product.",
      "officialWebsiteUrl": "https://examplesettlement.com",
      "sourceUrls": ["https://examplesettlement.com"]
    }
  ]
}`;

// JSON bulk import. Imported rows are created unverified + unpublished.
export function AdminImport() {
  const router = useRouter();
  const [json, setJson] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function importJson() {
    setBusy(true);
    setMsg(null);
    let payload: unknown;
    try {
      payload = JSON.parse(json);
    } catch {
      setMsg("Invalid JSON.");
      setBusy(false);
      return;
    }
    const res = await fetch("/api/admin/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setMsg(res.ok ? `Imported ${data.created} settlements (unverified, draft).` : data.error ?? "Import failed.");
    if (res.ok) {
      setJson("");
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">JSON import</CardTitle>
        <p className="text-sm text-muted-foreground">
          Paste {`{ "settlements": [ ... ] }`}. Rows import as unverified drafts — review and publish
          them below.
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        <Textarea
          placeholder={EXAMPLE}
          value={json}
          onChange={(e) => setJson(e.target.value)}
          className="min-h-[160px] font-mono text-xs"
        />
        <div className="flex items-center gap-2">
          <Button onClick={importJson} disabled={busy || !json.trim()}>
            {busy ? "Importing…" : "Import"}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setJson(EXAMPLE)}>
            Load example
          </Button>
        </div>
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
      </CardContent>
    </Card>
  );
}
