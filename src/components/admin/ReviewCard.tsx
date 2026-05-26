"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface ReviewItem {
  id: string;
  slug: string;
  title: string;
  defendant: string;
  category: string;
  status: string;
  verificationStatus: string;
  isPublic: boolean;
  claimDeadline: string | null;
  proofRequired: string;
  noProofAllowed: boolean;
  payout: string;
  eligibilitySummary: string | null;
  verificationNotes: string | null;
  sourceConfidenceScore: number;
  scamFlags: string[];
  sources: { url: string; sourceType: string; isOfficial: boolean; linkStatus: string; evidence: Record<string, unknown> | null }[];
}

export function ReviewCard({ item }: { item: ReviewItem }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(path: string, body?: unknown) {
    setBusy(true);
    setError(null);
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Action failed");
    }
    setBusy(false);
    router.refresh();
  }

  const hasOfficial = item.sources.some((s) => s.isOfficial);
  // Publish is allowed only once verified + has an official source (the server
  // re-enforces full integrity; this just disables the obvious cases).
  const canPublish = item.verificationStatus === "verified" && hasOfficial && !item.isPublic;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">
              <Link href={`/settlements/${item.slug}`} className="hover:underline">{item.title}</Link>
            </CardTitle>
            <p className="text-sm text-muted-foreground">{item.defendant} · {item.category}</p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge tone={item.verificationStatus === "verified" ? "success" : "warning"}>
              {item.verificationStatus.replace(/_/g, " ")}
            </Badge>
            <Badge tone="neutral">conf {item.sourceConfidenceScore}/100</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div><span className="text-muted-foreground">Status</span><div className="capitalize">{item.status}</div></div>
          <div><span className="text-muted-foreground">Deadline</span><div>{item.claimDeadline?.slice(0, 10) ?? "—"}</div></div>
          <div><span className="text-muted-foreground">Proof</span><div className="capitalize">{item.proofRequired}</div></div>
          <div><span className="text-muted-foreground">Payout</span><div>{item.payout}</div></div>
        </div>

        {item.eligibilitySummary && <p className="text-foreground/80">{item.eligibilitySummary}</p>}

        {item.verificationNotes && (
          <p className="rounded-md bg-muted p-2 text-xs text-muted-foreground">{item.verificationNotes}</p>
        )}

        <div>
          <p className="text-xs font-semibold text-muted-foreground">Sources</p>
          <ul className="space-y-1">
            {item.sources.length === 0 && <li className="text-xs text-muted-foreground">No sources recorded.</li>}
            {item.sources.map((s, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 text-xs">
                <Badge tone={s.isOfficial ? "success" : "warning"}>{s.isOfficial ? "official" : "secondary"}</Badge>
                <Badge tone={s.linkStatus === "ok" ? "neutral" : "danger"}>{s.linkStatus}</Badge>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all text-primary hover:underline">{s.url}</a>
              </li>
            ))}
          </ul>
        </div>

        {/* Evidence quotes captured during extraction */}
        {item.sources.some((s) => s.evidence && Object.keys(s.evidence).length > 0) && (
          <details className="text-xs">
            <summary className="cursor-pointer text-muted-foreground">Evidence quotes</summary>
            <pre className="mt-1 max-h-48 overflow-auto rounded-md bg-muted p-2">
              {JSON.stringify(item.sources.map((s) => s.evidence).filter(Boolean), null, 2)}
            </pre>
          </details>
        )}

        {item.scamFlags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.scamFlags.map((f) => (
              <Badge key={f} tone={f === "possible_scam" || f === "do_not_use" ? "danger" : "warning"}>{f.replace(/_/g, " ")}</Badge>
            ))}
          </div>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex flex-wrap gap-2 pt-1">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => act("/api/admin/verify", { id: item.id })}>
            Verify
          </Button>
          <Button
            size="sm"
            disabled={busy || !canPublish}
            title={canPublish ? undefined : "Verify + official source required before publishing"}
            onClick={() => act(`/api/admin/publish/${item.id}`)}
          >
            Publish
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(`/api/admin/reverify/${item.id}`)}>
            Re-check links
          </Button>
          <Button size="sm" variant="danger" disabled={busy} onClick={() => act(`/api/admin/reject/${item.id}`, { reason: "rejected in review" })}>
            Reject
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
