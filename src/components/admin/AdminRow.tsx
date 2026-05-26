"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { VerificationStatus } from "@/lib/types";

const STATUS_TONE: Record<VerificationStatus, "success" | "warning" | "neutral" | "danger" | "info"> = {
  verified: "success",
  needs_review: "warning",
  secondary_only: "warning",
  rejected: "danger",
  test_data: "info",
};

export function AdminRow({
  s,
}: {
  s: {
    id: string;
    slug: string;
    title: string;
    administrator: string | null;
    sourceUrls: string[];
    lastVerifiedAt: string | null;
    sourceConfidenceScore: number;
    verificationStatus: VerificationStatus;
    isPublic: boolean;
    isTestData: boolean;
    scamFlags: string[];
    missingFields: string[];
    duplicate: boolean;
  };
}) {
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
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Action failed");
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <tr className="border-b border-border align-top">
      <td className="py-3 pr-4">
        <Link href={`/settlements/${s.slug}`} className="font-medium hover:underline">
          {s.title}
        </Link>
        <div className="text-xs text-muted-foreground">{s.administrator ?? "No administrator"}</div>
        <div className="mt-1 break-all text-xs text-muted-foreground">
          {s.sourceUrls.join(" · ") || "No sources"}
        </div>
        {error && <div className="mt-1 text-xs text-danger">{error}</div>}
      </td>
      <td className="py-3 pr-4 text-xs text-muted-foreground">
        {s.lastVerifiedAt ? s.lastVerifiedAt.slice(0, 10) : "never"}
      </td>
      <td className="py-3 pr-4 text-sm">{s.sourceConfidenceScore}</td>
      <td className="py-3 pr-4">
        <div className="flex flex-col gap-1">
          {s.missingFields.length > 0 && (
            <Badge tone="warning">missing: {s.missingFields.join(", ")}</Badge>
          )}
          {s.duplicate && <Badge tone="danger">possible duplicate</Badge>}
          {s.scamFlags
            .filter((f) => ["possible_scam", "do_not_use", "unknown_administrator_domain", "no_https"].includes(f))
            .map((f) => (
              <Badge key={f} tone={f === "possible_scam" || f === "do_not_use" ? "danger" : "warning"}>
                {f.replace(/_/g, " ")}
              </Badge>
            ))}
          {s.missingFields.length === 0 && !s.duplicate && s.scamFlags.length === 0 && (
            <Badge tone="success">clean</Badge>
          )}
        </div>
      </td>
      <td className="py-3 pr-4">
        <div className="flex flex-col gap-1">
          <Badge tone={STATUS_TONE[s.verificationStatus]}>{s.verificationStatus.replace(/_/g, " ")}</Badge>
          <Badge tone={s.isPublic ? "info" : "neutral"}>{s.isPublic ? "public" : "hidden"}</Badge>
          {s.isTestData && <Badge tone="info">test data</Badge>}
        </div>
      </td>
      <td className="py-3">
        <div className="flex flex-col gap-1">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => act(`/api/admin/verify`, { id: s.id })}>
            Verify
          </Button>
          {s.isPublic ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => act(`/api/admin/publish/${s.id}`, { makePublic: false })}>
              Unpublish
            </Button>
          ) : (
            <Button size="sm" disabled={busy} onClick={() => act(`/api/admin/publish/${s.id}`)}>
              Publish
            </Button>
          )}
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(`/api/admin/reject/${s.id}`, { reason: "rejected by admin" })}>
            Reject
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(`/api/admin/reverify/${s.id}`)}>
            Re-check
          </Button>
        </div>
      </td>
    </tr>
  );
}
