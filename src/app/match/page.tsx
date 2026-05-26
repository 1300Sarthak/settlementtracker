"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { LegalDisclaimer } from "@/components/Disclaimer";
import { Trash2 } from "lucide-react";

interface Evidence {
  id: string;
  merchant: string | null;
  product: string | null;
  transactionDate: string | null;
  evidenceType: string | null;
  sourceType: string;
}
interface Match {
  settlementId: string;
  title: string;
  defendant: string;
  category: string;
  deadline: string | null;
  score: number;
  label: string;
  proofStatus: string;
  noProofAllowed: boolean;
  matchReasons: string[];
}

export default function MatchPage() {
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [manual, setManual] = useState({ merchant: "", product: "", transactionDate: "" });
  const [csv, setCsv] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadEvidence = useCallback(async () => {
    const res = await fetch("/api/evidence");
    const data = await res.json();
    setEvidence(data.evidence ?? []);
  }, []);

  useEffect(() => {
    // Intentional: load the user's saved evidence once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadEvidence();
  }, [loadEvidence]);

  async function addManual() {
    if (!manual.merchant && !manual.product) return;
    setBusy(true);
    await fetch("/api/evidence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        merchant: manual.merchant || undefined,
        product: manual.product || undefined,
        transactionDate: manual.transactionDate || undefined,
        evidenceType: "manual entry",
      }),
    });
    setManual({ merchant: "", product: "", transactionDate: "" });
    await loadEvidence();
    setBusy(false);
  }

  async function importCsv() {
    if (!csv.trim()) return;
    setBusy(true);
    const res = await fetch("/api/evidence/import-csv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv }),
    });
    const data = await res.json();
    setMsg(res.ok ? `Imported ${data.imported} rows.` : data.error ?? "Import failed.");
    setCsv("");
    await loadEvidence();
    setBusy(false);
  }

  async function removeEvidence(id: string) {
    await fetch(`/api/evidence?id=${id}`, { method: "DELETE" });
    await loadEvidence();
  }

  async function runMatch() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/match/run", { method: "POST" });
    const data = await res.json();
    setMatches(data.matches ?? []);
    if (data.message) setMsg(data.message);
    setBusy(false);
  }

  async function saveMatch(m: Match) {
    await fetch("/api/tracker", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settlementId: m.settlementId,
        userStatus: "saved",
        matchScore: m.score,
        proofStatus: m.proofStatus,
      }),
    });
    setMsg(`Saved "${m.title}" to your tracker.`);
  }

  const tone = (label: string) =>
    label === "strong" ? "success" : label === "likely" ? "info" : label === "possible" ? "warning" : "neutral";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Match my purchases</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Add purchases manually or import an order/transaction CSV (Amazon, bank, Instacart). We
          match them to open settlements. Your data stays in your account, sensitive numbers are
          redacted on import, and nothing is auto-filed. Only file claims you honestly qualify for.
        </p>
      </div>
      <LegalDisclaimer />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add a purchase</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Input
              placeholder="Merchant / company (e.g. Tom's of Maine)"
              value={manual.merchant}
              onChange={(e) => setManual({ ...manual, merchant: e.target.value })}
            />
            <Input
              placeholder="Product (optional)"
              value={manual.product}
              onChange={(e) => setManual({ ...manual, product: e.target.value })}
            />
            <Input
              type="date"
              value={manual.transactionDate}
              onChange={(e) => setManual({ ...manual, transactionDate: e.target.value })}
            />
            <Button onClick={addManual} disabled={busy} className="w-full">
              Add purchase
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Import a CSV</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Textarea
              placeholder={"Paste CSV here. Recognized columns include:\nDate, Merchant/Seller, Product/Title, Amount/Total"}
              value={csv}
              onChange={(e) => setCsv(e.target.value)}
              className="min-h-[120px] font-mono text-xs"
            />
            <Button onClick={importCsv} disabled={busy} variant="outline" className="w-full">
              Import CSV (redacted)
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your purchases ({evidence.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {evidence.length === 0 ? (
            <p className="text-sm text-muted-foreground">No purchases added yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {evidence.map((e) => (
                <li key={e.id} className="flex items-center justify-between py-2 text-sm">
                  <span>
                    <span className="font-medium">{e.merchant ?? e.product}</span>
                    {e.product && e.merchant && <span className="text-muted-foreground"> · {e.product}</span>}
                    {e.transactionDate && (
                      <span className="text-muted-foreground"> · {e.transactionDate.slice(0, 10)}</span>
                    )}
                    <Badge tone="neutral" className="ml-2">{e.sourceType}</Badge>
                  </span>
                  <button onClick={() => removeEvidence(e.id)} title="Remove" className="text-muted-foreground hover:text-danger">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Button onClick={runMatch} disabled={busy || evidence.length === 0} className="mt-4">
            {busy ? "Matching…" : "Find my matches"}
          </Button>
        </CardContent>
      </Card>

      {msg && <p className="text-sm text-muted-foreground">{msg}</p>}

      {matches && (
        <div>
          <h2 className="mb-3 text-lg font-semibold">
            {matches.length} potential {matches.length === 1 ? "match" : "matches"}
          </h2>
          <div className="grid gap-3">
            {matches.map((m) => (
              <Card key={m.settlementId}>
                <CardContent className="flex flex-col gap-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/settlements/${m.settlementId}`} className="font-medium hover:underline">
                      {m.title}
                    </Link>
                    <div className="flex items-center gap-2">
                      <Badge tone={tone(m.label)}>{m.label} · {m.score}/100</Badge>
                      {m.noProofAllowed && <Badge tone="success">No proof</Badge>}
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {m.defendant} · {m.category} {m.deadline && `· deadline ${m.deadline.slice(0, 10)}`}
                  </p>
                  {m.matchReasons.length > 0 && (
                    <ul className="list-inside list-disc text-sm text-foreground/80">
                      {m.matchReasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  )}
                  <div className="flex gap-2 pt-1">
                    <Button size="sm" variant="outline" onClick={() => saveMatch(m)}>
                      Save to tracker
                    </Button>
                    <Link href={`/settlements/${m.settlementId}#eligibility`} className="text-sm text-primary hover:underline self-center">
                      Check eligibility
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
