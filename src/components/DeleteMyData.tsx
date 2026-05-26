"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function DeleteMyData() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function del() {
    setBusy(true);
    const res = await fetch("/api/me/data", { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    setMsg(
      res.ok
        ? `Deleted ${data.deleted.evidence} purchases, ${data.deleted.matches} tracked claims, and ${data.deleted.reminders} reminders.`
        : "Could not delete data."
    );
    setConfirming(false);
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      {!confirming ? (
        <Button variant="danger" onClick={() => setConfirming(true)}>
          Delete all my data
        </Button>
      ) : (
        <div className="flex items-center gap-2">
          <span className="text-sm">This permanently erases your purchases, tracked claims, and reminders.</span>
          <Button variant="danger" size="sm" disabled={busy} onClick={del}>
            Confirm delete
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      )}
      {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
    </div>
  );
}
