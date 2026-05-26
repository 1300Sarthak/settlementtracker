import { querySettlements } from "@/lib/settlements";
import { SettlementCard } from "@/components/SettlementCard";
import { CalendarClock } from "lucide-react";

export const dynamic = "force-dynamic";

// Open claims sorted by soonest deadline.
export default async function DeadlinesPage() {
  const settlements = await querySettlements({ openOnly: true, sort: "deadline" });

  return (
    <div>
      <div className="mb-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <CalendarClock className="h-6 w-6 text-primary" /> Upcoming deadlines
        </h1>
        <p className="text-sm text-muted-foreground">
          Open claims ordered by how soon they close. Don&apos;t miss a filing window.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {settlements.map((s) => (
          <SettlementCard key={s.id} s={s} />
        ))}
      </div>
    </div>
  );
}
