import Link from "next/link";
import { prisma } from "@/lib/db";
import { toView } from "@/lib/settlements";
import { formatUsd } from "@/lib/utils";
import { ReviewCard, type ReviewItem } from "@/components/admin/ReviewCard";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

function payoutText(min: number | string | null | undefined, max: number | string | null | undefined): string {
  const lo = formatUsd(min);
  const hi = formatUsd(max);
  if (!lo && !hi) return "varies";
  if (hi && !lo) return `up to ${hi}`;
  if (lo && !hi) return `from ${lo}`;
  return lo === hi ? lo! : `${lo}–${hi}`;
}

export default async function ReviewQueuePage() {
  const rows = await prisma.settlement.findMany({
    where: {
      OR: [
        { verificationStatus: "needs_review" },
        { verificationStatus: "secondary_only" },
        { AND: [{ verificationStatus: "verified" }, { isPublic: false }] },
      ],
    },
    include: { sources: true },
    orderBy: { updatedAt: "desc" },
  });

  const items: ReviewItem[] = rows.map((r) => {
    const v = toView(r);
    return {
      id: v.id,
      slug: v.slug,
      title: v.title,
      defendant: v.defendantCompany,
      category: v.category,
      status: v.status,
      verificationStatus: v.verificationStatus,
      isPublic: v.isPublic,
      claimDeadline: v.claimDeadline,
      proofRequired: v.proofRequired,
      noProofAllowed: v.noProofAllowed ?? false,
      payout: payoutText(v.payoutEstimateMin, v.payoutEstimateMax),
      eligibilitySummary: v.eligibilitySummary ?? null,
      verificationNotes: v.verificationNotes,
      sourceConfidenceScore: v.sourceConfidenceScore ?? 0,
      scamFlags: v.scamFlags,
      sources: r.sources.map((s) => ({
        url: s.url,
        sourceType: s.sourceType,
        isOfficial: s.isOfficial,
        linkStatus: s.linkStatus,
        evidence: (s.evidenceJson as Record<string, unknown> | null) ?? null,
      })),
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Review queue</h1>
          <p className="text-sm text-muted-foreground">
            {items.length} listing{items.length === 1 ? "" : "s"} awaiting review. Publish only data
            confirmed against an official source.
          </p>
        </div>
        <Link href="/admin" className={buttonVariants({ variant: "outline" })}>Back to admin</Link>
      </div>

      {items.length === 0 ? (
        <p className="rounded-md border border-border bg-card p-8 text-center text-muted-foreground">
          Nothing to review. Run discovery or paste an official page to add candidates.
        </p>
      ) : (
        <div className="grid gap-4">
          {items.map((item) => (
            <ReviewCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
