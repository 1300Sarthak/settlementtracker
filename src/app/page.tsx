import Link from "next/link";
import { querySettlements } from "@/lib/settlements";
import { SettlementCard } from "@/components/SettlementCard";
import { buttonVariants } from "@/components/ui/button";
import { HomeSearch } from "@/components/HomeSearch";
import { ShieldCheck, CalendarClock, Search, ListChecks } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function Home() {
  const closingSoon = (await querySettlements({ openOnly: true, sort: "deadline" })).slice(0, 4);

  const tiles = [
    { href: "/settlements", icon: Search, label: "Browse all", desc: "Search & filter every settlement" },
    { href: "/settlements/no-proof", icon: ShieldCheck, label: "No-proof claims", desc: "Proof of purchase not required" },
    { href: "/settlements/deadlines", icon: CalendarClock, label: "Closing soon", desc: "Sorted by deadline" },
    { href: "/match", icon: ListChecks, label: "Match my purchases", desc: "Find claims from your history" },
  ];

  return (
    <div className="flex flex-col gap-10">
      <section className="rounded-xl border border-border bg-card p-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Find legitimate settlements you may qualify for
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
          Class-action, consumer, and government refund settlements with deadlines, proof
          requirements, payout estimates, and official filing links. File only claims you honestly
          qualify for.
        </p>
        <div className="mx-auto mt-6 max-w-xl">
          <HomeSearch />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="rounded-lg border border-border bg-card p-5 transition-colors hover:bg-muted"
          >
            <t.icon className="h-6 w-6 text-primary" />
            <h2 className="mt-3 font-semibold">{t.label}</h2>
            <p className="text-sm text-muted-foreground">{t.desc}</p>
          </Link>
        ))}
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Closing soon</h2>
          <Link
            href="/settlements/deadlines"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            View all deadlines
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {closingSoon.map((s) => (
            <SettlementCard key={s.id} s={s} />
          ))}
        </div>
      </section>
    </div>
  );
}
