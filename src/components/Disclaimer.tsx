import { ShieldAlert, Info } from "lucide-react";

// Phase 7 wording — used verbatim. Rendered on every filing/detail surface.
export const LEGAL_DISCLAIMER =
  "Only submit a claim if the information is true and you meet the settlement's eligibility requirements. Many claim forms require certification under penalty of perjury. This app helps organize public settlement information but does not provide legal advice.";

export const SAFETY_WARNINGS = [
  "Do not file duplicate claims.",
  "Do not claim purchases you did not make.",
  "Do not invent proof.",
  "Do not use fake names or addresses.",
  "Use the official claim form only.",
  "Never pay someone to receive settlement money.",
  "Watch for fake settlement texts and emails.",
];

export function LegalDisclaimer({ className = "" }: { className?: string }) {
  return (
    <div className={`flex gap-2 rounded-md border border-border bg-muted p-3 text-sm text-muted-foreground ${className}`}>
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <p>{LEGAL_DISCLAIMER}</p>
    </div>
  );
}

export function SafetyWarnings({ className = "" }: { className?: string }) {
  return (
    <div className={`rounded-md border border-warning-bg bg-warning-bg/40 p-4 ${className}`}>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-warning">
        <ShieldAlert className="h-4 w-4" /> Before you file — stay safe and honest
      </h3>
      <ul className="list-inside list-disc space-y-1 text-sm text-foreground/80">
        {SAFETY_WARNINGS.map((w) => (
          <li key={w}>{w}</li>
        ))}
      </ul>
    </div>
  );
}
