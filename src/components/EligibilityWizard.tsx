"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { EligibilityResult, EligibilityLabel } from "@/lib/eligibility";
import { ExternalLink } from "lucide-react";

const LABEL_META: Record<EligibilityLabel, { text: string; tone: "success" | "info" | "warning" | "neutral" | "danger" }> = {
  strong: { text: "Strong match", tone: "success" },
  likely: { text: "Likely match", tone: "info" },
  possible: { text: "Possible match", tone: "warning" },
  weak: { text: "Weak match", tone: "neutral" },
  not_eligible: { text: "Not eligible", tone: "danger" },
};

export function EligibilityWizard({
  settlementId,
  claimFormUrl,
}: {
  settlementId: string;
  claimFormUrl: string | null;
}) {
  const [form, setForm] = useState({
    usedProductOrService: false,
    approxPurchaseDate: "",
    stateOfResidence: "",
    hasProof: false,
    noticeId: "",
    alreadyFiled: false,
    inExcludedGroup: false,
    certifyTruthful: false,
  });
  const [result, setResult] = useState<EligibilityResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    setBusy(true);
    setSaved(false);
    try {
      const res = await fetch("/api/eligibility/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settlementId,
          usedProductOrService: form.usedProductOrService,
          approxPurchaseDate: form.approxPurchaseDate || null,
          stateOfResidence: form.stateOfResidence || null,
          hasProof: form.hasProof,
          noticeId: form.noticeId || null,
          alreadyFiled: form.alreadyFiled,
          inExcludedGroup: form.inExcludedGroup,
          certifyTruthful: form.certifyTruthful,
        }),
      });
      const data = await res.json();
      setResult(data.result ?? null);
    } finally {
      setBusy(false);
    }
  }

  async function saveResult() {
    if (!result) return;
    await fetch("/api/tracker", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settlementId,
        userStatus: result.label === "not_eligible" ? "not_eligible" : "saved",
        matchScore: result.score,
        proofStatus: result.proofStatus,
      }),
    });
    setSaved(true);
  }

  // Rendered via function call (not <Check/>) so it stays a helper, not a nested component.
  const check = (k: keyof typeof form, label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={form[k] as boolean}
        onChange={(e) => set(k, e.target.checked as never)}
        className="h-4 w-4"
      />
      {label}
    </label>
  );

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Check your eligibility</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {check("usedProductOrService", "I bought or used this product/service")}
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">
              Approximate purchase date
            </label>
            <Input
              type="date"
              value={form.approxPurchaseDate}
              onChange={(e) => set("approxPurchaseDate", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">
              State of residence during the claim period
            </label>
            <Select
              value={form.stateOfResidence}
              onChange={(e) => set("stateOfResidence", e.target.value)}
            >
              <option value="">Select state</option>
              {US_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
          {check("hasProof", "I have proof (receipt, email, statement, order history)")}
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">
              Notice ID / Claim ID (optional)
            </label>
            <Input
              value={form.noticeId}
              onChange={(e) => set("noticeId", e.target.value)}
              placeholder="If you received one"
            />
          </div>
          {check("alreadyFiled", "I already filed a claim for this settlement")}
          {check("inExcludedGroup", "I am part of an excluded group")}
          <label className="flex items-start gap-2 rounded-md border border-border bg-muted p-2 text-sm">
            <input
              type="checkbox"
              checked={form.certifyTruthful}
              onChange={(e) => set("certifyTruthful", e.target.checked)}
              className="mt-0.5 h-4 w-4"
            />
            <span>
              I certify the information I entered is true. I understand claim forms often require
              certification under penalty of perjury.
            </span>
          </label>
          <Button onClick={submit} disabled={busy} className="w-full">
            {busy ? "Checking…" : "Check eligibility"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Result</CardTitle>
        </CardHeader>
        <CardContent>
          {!result ? (
            <p className="text-sm text-muted-foreground">
              Answer the questions and check your eligibility. This tool estimates eligibility from
              public settlement information — it does not guarantee a payout or provide legal advice.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge tone={LABEL_META[result.label].tone}>{LABEL_META[result.label].text}</Badge>
                <span className="text-sm text-muted-foreground">Score {result.score}/100</span>
              </div>
              <p className="text-sm font-medium">{result.recommendation}</p>

              {result.reasons.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">Why</p>
                  <ul className="list-inside list-disc text-sm text-foreground/80">
                    {result.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
              {result.missing.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">What to confirm or prepare</p>
                  <ul className="list-inside list-disc text-sm text-foreground/80">
                    {result.missing.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-sm">
                {result.noProofAllowed
                  ? "The official source indicates proof of purchase is not required to file."
                  : result.proofNeeded
                    ? "This settlement requires proof of purchase to file."
                    : "Proof requirement is unclear — check the official source."}
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={saveResult}>
                  {saved ? "Saved" : "Save to my claims"}
                </Button>
                {claimFormUrl && result.label !== "not_eligible" && (
                  <a
                    href={claimFormUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                  >
                    Open official claim form <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC",
];
