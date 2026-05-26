import { formatDate } from "@/lib/utils";
import type { SettlementView } from "@/lib/settlements";
import { CheckCircle2, ExternalLink } from "lucide-react";

// Step-by-step filing guide. Deliberately generic and honest: it never tells the
// user they qualify — it tells them to confirm they qualify before filing.
export function FilingChecklist({ s }: { s: SettlementView }) {
  const steps: React.ReactNode[] = [
    <>Confirm you meet the eligibility requirements below — only file if they honestly apply to you.</>,
    s.requiredDocuments.length > 0 ? (
      <>Gather the required documents: {s.requiredDocuments.join(", ")}.</>
    ) : s.proofRequired === "no" ? (
      <>No proof of purchase is required by the official source, but your claim must still be truthful.</>
    ) : (
      <>Gather any proof of purchase you have (receipts, order history, statements).</>
    ),
    s.claimFormUrl ? (
      <>
        Open the{" "}
        <a
          href={s.claimFormUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          official claim form <ExternalLink className="h-3 w-3" />
        </a>{" "}
        — use only the official site.
      </>
    ) : (
      <>Find the official claim form on the official settlement website (linked below).</>
    ),
    <>Complete the form truthfully and certify the information is accurate.</>,
    <>Submit before the deadline{s.claimDeadline ? `: ${formatDate(s.claimDeadline)}` : ""}.</>,
    <>Save your confirmation number and mark this claim as filed in your tracker.</>,
  ];

  return (
    <ol className="space-y-3">
      {steps.map((step, i) => (
        <li key={i} className="flex gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <span className="text-sm text-foreground/90">{step}</span>
        </li>
      ))}
    </ol>
  );
}
