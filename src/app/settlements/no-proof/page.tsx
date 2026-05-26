import { querySettlements } from "@/lib/settlements";
import { SettlementCard } from "@/components/SettlementCard";
import { ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

// Shows ONLY settlements where the official source indicates proof of purchase is
// not required (proofRequired no/optional). "No proof" means the official claim form
// says proof is not required — NOT that a user may file a claim they don't qualify for.
export default async function NoProofPage() {
  const settlements = await querySettlements({ proof: "no", openOnly: true, sort: "no-proof" });

  return (
    <div>
      <div className="mb-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <ShieldCheck className="h-6 w-6 text-success" /> No-proof claims
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Open settlements where the official source states that proof of purchase is{" "}
          <strong>not required</strong> to file (some allow a no-proof claim up to a capped amount).
          You must still honestly meet the eligibility requirements — this is not permission to file
          a claim you do not qualify for.
        </p>
      </div>
      {settlements.length === 0 ? (
        <p className="rounded-md border border-border bg-card p-8 text-center text-muted-foreground">
          No open no-proof settlements right now.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {settlements.map((s) => (
            <SettlementCard key={s.id} s={s} />
          ))}
        </div>
      )}
    </div>
  );
}
