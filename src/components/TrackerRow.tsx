"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2 } from "lucide-react";

const STATUSES = ["saved", "filed", "pending", "paid", "missed", "not_eligible", "ignored"] as const;

export function TrackerRow({
  match,
}: {
  match: {
    settlementId: string;
    slug: string;
    title: string;
    defendant: string;
    userStatus: string;
    matchScore: number;
    deadline: string | null;
  };
}) {
  const router = useRouter();
  const [status, setStatus] = useState(match.userStatus);
  const [busy, setBusy] = useState(false);

  async function update(next: string) {
    setBusy(true);
    setStatus(next);
    await fetch("/api/tracker", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settlementId: match.settlementId, userStatus: next }),
    });
    setBusy(false);
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    await fetch(`/api/tracker?settlementId=${match.settlementId}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <tr className="border-b border-border">
      <td className="py-3 pr-4">
        <Link href={`/settlements/${match.slug}`} className="font-medium hover:underline">
          {match.title}
        </Link>
        <div className="text-xs text-muted-foreground">{match.defendant}</div>
      </td>
      <td className="py-3 pr-4 text-sm text-muted-foreground">{match.deadline ?? "—"}</td>
      <td className="py-3 pr-4">
        <Badge tone={match.matchScore >= 65 ? "success" : match.matchScore >= 40 ? "info" : "neutral"}>
          {match.matchScore}/100
        </Badge>
      </td>
      <td className="py-3 pr-4">
        <Select value={status} disabled={busy} onChange={(e) => update(e.target.value)} className="h-8 w-36 text-xs">
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </Select>
      </td>
      <td className="py-3">
        <Button variant="ghost" size="icon" onClick={remove} disabled={busy} title="Remove">
          <Trash2 className="h-4 w-4" />
        </Button>
      </td>
    </tr>
  );
}
