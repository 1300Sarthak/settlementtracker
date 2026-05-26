"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";

const SOURCES = [
  { value: "all", label: "All sources" },
  { value: "ftc", label: "FTC Refunds (official)" },
  { value: "cfpb", label: "CFPB Payments (official)" },
  { value: "consumerAction", label: "Consumer Action (discovery)" },
  { value: "topClassActions", label: "Top Class Actions (discovery)" },
  { value: "classActionOrg", label: "ClassAction.org (discovery)" },
];

// Triggers a live discovery job. Government sources auto-ingest official case pages
// as needs_review; secondary sources surface candidates only. Never auto-publishes.
export function AdminDiscover() {
  const router = useRouter();
  const [source, setSource] = useState("ftc");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/discover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.job) {
      const out = data.job.outputPayload ?? {};
      setMsg(
        data.job.status === "failed"
          ? `Discovery failed${data.job.errorMessage ? `: ${data.job.errorMessage}` : " (no candidates found)"}.`
          : `Discovered ${out.discovered ?? 0} candidates, ingested ${out.ingested ?? 0} for review.`
      );
    } else {
      setMsg(data.error ?? "Discovery failed.");
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Live discovery</CardTitle>
        <p className="text-sm text-muted-foreground">
          Scrape trusted listing pages for candidate settlements. Government sources link to official
          case pages and are ingested for review; secondary databases are discovery-only.
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        <Select value={source} onChange={(e) => setSource(e.target.value)}>
          {SOURCES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </Select>
        <Button onClick={run} disabled={busy}>
          {busy ? "Discovering…" : "Run discovery"}
        </Button>
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
      </CardContent>
    </Card>
  );
}
