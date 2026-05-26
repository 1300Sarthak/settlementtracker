"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function AdminRow({
  s,
}: {
  s: {
    id: string;
    title: string;
    administrator: string | null;
    sourceUrls: string[];
    lastVerifiedAt: string | null;
    sourceConfidenceScore: number;
    verified: boolean;
    published: boolean;
    scamFlags: string[];
    missingFields: string[];
    duplicate: boolean;
  };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function patch(data: { published?: boolean; verified?: boolean }) {
    setBusy(true);
    await fetch(`/api/admin/settlements/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <tr className="border-b border-border align-top">
      <td className="py-3 pr-4">
        <Link href={`/settlements/${s.id}`} className="font-medium hover:underline">
          {s.title}
        </Link>
        <div className="text-xs text-muted-foreground">{s.administrator ?? "No administrator"}</div>
        <div className="mt-1 break-all text-xs text-muted-foreground">
          {s.sourceUrls.join(" · ") || "No sources"}
        </div>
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
          <Badge tone={s.verified ? "success" : "neutral"}>{s.verified ? "verified" : "unverified"}</Badge>
          <Badge tone={s.published ? "info" : "neutral"}>{s.published ? "published" : "draft"}</Badge>
        </div>
      </td>
      <td className="py-3">
        <div className="flex flex-col gap-1">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => patch({ verified: !s.verified })}>
            {s.verified ? "Unverify" : "Verify"}
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => patch({ published: !s.published })}>
            {s.published ? "Unpublish" : "Publish"}
          </Button>
        </div>
      </td>
    </tr>
  );
}
