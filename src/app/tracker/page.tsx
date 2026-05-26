import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/user";
import { TrackerRow } from "@/components/TrackerRow";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TrackerPage() {
  const user = await getCurrentUser();
  const [matches, reminders] = await Promise.all([
    prisma.eligibilityMatch.findMany({
      where: { userId: user.id },
      include: { settlement: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.reminder.findMany({
      where: { userId: user.id },
      include: { settlement: { select: { title: true, slug: true } } },
      orderBy: { reminderDate: "asc" },
    }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">My claim tracker</h1>
        <p className="text-sm text-muted-foreground">
          Saved, filed, and tracked claims. Update the status as you progress. Never file duplicate
          claims.
        </p>
      </div>

      {matches.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-8 text-center text-muted-foreground">
          You haven&apos;t saved any claims yet.{" "}
          <Link href="/settlements" className="text-primary hover:underline">
            Browse settlements
          </Link>
          .
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card p-4">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th className="pb-2 pr-4 font-medium">Settlement</th>
                <th className="pb-2 pr-4 font-medium">Deadline</th>
                <th className="pb-2 pr-4 font-medium">Match</th>
                <th className="pb-2 pr-4 font-medium">Status</th>
                <th className="pb-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {matches.map((m) => (
                <TrackerRow
                  key={m.id}
                  match={{
                    settlementId: m.settlementId,
                    slug: m.settlement.slug,
                    title: m.settlement.title,
                    defendant: m.settlement.defendantCompany,
                    userStatus: m.userStatus,
                    matchScore: m.matchScore,
                    deadline: m.settlement.claimDeadline
                      ? formatDate(m.settlement.claimDeadline)
                      : null,
                  }}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div>
        <h2 className="mb-2 text-lg font-semibold">Reminders</h2>
        {reminders.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No reminders scheduled. Open a settlement and choose “Remind me before deadline.”
          </p>
        ) : (
          <ul className="space-y-2">
            {reminders.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between rounded-md border border-border bg-card px-4 py-2 text-sm"
              >
                <Link href={`/settlements/${r.settlement.slug}`} className="hover:underline">
                  {r.settlement.title}
                </Link>
                <span className="text-muted-foreground">
                  {formatDate(r.reminderDate)} {r.sentAt ? "· sent" : "· scheduled"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Link href="/privacy" className={buttonVariants({ variant: "outline", size: "sm" }) + " self-start"}>
        Manage my data & privacy
      </Link>
    </div>
  );
}
