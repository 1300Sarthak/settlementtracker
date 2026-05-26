import { prisma } from "@/lib/db";
import { checkLink } from "@/lib/ingestion/linkCheck";
import { fetchSource } from "@/lib/ingestion/fetchService";
import { daysUntil } from "@/lib/dates";
import type { VerificationStatus } from "@/lib/types";

/**
 * Re-verification (plan Phase 15). For an existing listing: re-check its links,
 * detect an elapsed deadline, and detect official-source content changes. Anything
 * that undermines trust (broken claim link, vanished/changed source, expired open
 * claim) flips the listing to needs_review and pulls it from public view. Network
 * is injected for tests.
 */

export interface ReverifyResult {
  settlementId: string;
  changes: string[];
  verificationStatus: VerificationStatus;
  isPublic: boolean;
}

function nextReverifyDate(deadline: Date | null, now: Date): Date {
  const days = daysUntil(deadline ?? null, now);
  // Daily when the deadline is within 14 days; otherwise weekly.
  const intervalDays = days !== null && days >= 0 && days <= 14 ? 1 : 7;
  return new Date(now.getTime() + intervalDays * 86400000);
}

export async function reverifySettlement(id: string, fetchFn: typeof fetch = fetch): Promise<ReverifyResult | null> {
  const s = await prisma.settlement.findUnique({ where: { id } });
  if (!s) return null;

  const now = new Date();
  const changes: string[] = [];
  let verificationStatus: VerificationStatus = s.verificationStatus;
  let isPublic = s.isPublic;
  let status = s.status;

  // 1) Link checks for official site + claim form.
  for (const url of [s.officialWebsiteUrl, s.claimFormUrl].filter(Boolean) as string[]) {
    const lc = await checkLink(url, fetchFn);
    await prisma.linkCheck.create({
      data: { settlementId: id, url, ok: lc.ok, statusCode: lc.statusCode, finalUrl: lc.finalUrl, errorMessage: lc.error ?? null },
    });
    if (!lc.ok || lc.linkStatus === "suspicious") {
      changes.push(`link problem: ${url} (${lc.linkStatus})`);
      verificationStatus = "needs_review";
      isPublic = false;
    }
  }

  // 2) Elapsed deadline → close (plan Phase 15).
  const days = daysUntil(s.claimDeadline, now);
  if (days !== null && days < 0 && status === "open") {
    status = "closed";
    changes.push("deadline passed → status closed");
  }

  // 3) Official source content change → needs_review.
  if (s.officialWebsiteUrl) {
    const fetched = await fetchSource(s.officialWebsiteUrl, { fetchFn });
    if (!fetched.ok) {
      changes.push("official source could not be fetched");
      verificationStatus = "needs_review";
      isPublic = false;
    } else {
      const latest = await prisma.settlementSource.findFirst({
        where: { settlementId: id, url: s.officialWebsiteUrl },
        orderBy: { createdAt: "desc" },
      });
      if (latest?.contentHash && fetched.contentHash && latest.contentHash !== fetched.contentHash) {
        changes.push("official source content changed");
        verificationStatus = "needs_review";
        isPublic = false;
        await prisma.settlementSource.create({
          data: {
            settlementId: id,
            url: s.officialWebsiteUrl,
            sourceType: latest.sourceType,
            fetchedAt: now,
            httpStatus: fetched.httpStatus,
            finalUrlAfterRedirect: fetched.finalUrl,
            contentHash: fetched.contentHash,
            isOfficial: latest.isOfficial,
            linkStatus: "ok",
          },
        });
      }
    }
  }

  await prisma.settlement.update({
    where: { id },
    data: {
      status,
      verificationStatus,
      isPublic,
      lastVerifiedAt: now,
      nextReverifyAt: nextReverifyDate(s.claimDeadline, now),
      verificationNotes: changes.length ? changes.join("; ") : "Re-verified: no changes.",
    },
  });

  return { settlementId: id, changes, verificationStatus, isPublic };
}

/** Re-verify all public/open listings that are due (nextReverifyAt <= now). */
export async function reverifyDue(now: Date = new Date(), fetchFn: typeof fetch = fetch): Promise<ReverifyResult[]> {
  const due = await prisma.settlement.findMany({
    where: {
      OR: [{ nextReverifyAt: { lte: now } }, { nextReverifyAt: null }],
      isTestData: false,
      status: { in: ["open", "pending", "unknown"] },
    },
    select: { id: true },
  });
  const results: ReverifyResult[] = [];
  for (const { id } of due) {
    const r = await reverifySettlement(id, fetchFn);
    if (r) results.push(r);
  }
  return results;
}
