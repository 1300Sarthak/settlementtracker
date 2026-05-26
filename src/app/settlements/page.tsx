import { querySettlements, parseFilters, getCategories } from "@/lib/settlements";
import { SettlementCard } from "@/components/SettlementCard";
import { FilterBar } from "@/components/FilterBar";

export const dynamic = "force-dynamic";

export default async function SettlementsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const [settlements, categories] = await Promise.all([
    querySettlements(filters),
    getCategories(),
  ]);

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-bold">All settlements</h1>
        <p className="text-sm text-muted-foreground">
          {settlements.length} {settlements.length === 1 ? "settlement" : "settlements"} found. Only
          file claims you honestly qualify for.
        </p>
      </div>
      <FilterBar categories={categories} />
      {settlements.length === 0 ? (
        <p className="rounded-md border border-border bg-card p-8 text-center text-muted-foreground">
          No settlements match your filters.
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
