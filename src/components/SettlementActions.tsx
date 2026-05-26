"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Bookmark, CheckCircle2, BellRing } from "lucide-react";

export function SettlementActions({
  settlementId,
  hasDeadline,
}: {
  settlementId: string;
  hasDeadline: boolean;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function track(userStatus: "saved" | "filed") {
    setBusy(true);
    try {
      const res = await fetch("/api/tracker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settlementId, userStatus }),
      });
      setMsg(res.ok ? (userStatus === "saved" ? "Saved to your claims." : "Marked as filed.") : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function remind() {
    setBusy(true);
    try {
      const res = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settlementId }),
      });
      const data = await res.json().catch(() => ({}));
      setMsg(res.ok ? "Reminder scheduled (7 days before deadline)." : data.error ?? "Could not set reminder.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={busy} onClick={() => track("saved")}>
          <Bookmark className="h-4 w-4" /> Save to my claims
        </Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => track("filed")}>
          <CheckCircle2 className="h-4 w-4" /> Mark as filed
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={busy || !hasDeadline}
          title={hasDeadline ? undefined : "No deadline to remind about"}
          onClick={remind}
        >
          <BellRing className="h-4 w-4" /> Remind me before deadline
        </Button>
      </div>
      {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
    </div>
  );
}
