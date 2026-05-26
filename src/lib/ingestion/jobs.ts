import { prisma } from "@/lib/db";
import { ingestFromUrl } from "@/lib/ingestion/pipeline";
import { runDiscovery, type DiscoveryCandidate } from "@/lib/ingestion/discovery";
import type { JobType } from "@/generated/prisma";
import type { Prisma } from "@/generated/prisma";

/**
 * Minimal in-process ingestion job runner (plan Phase 4). Backed by the
 * IngestionJob table — no external broker. Jobs run sequentially when invoked by an
 * admin route or a script. Each run records status + output for the admin Jobs view.
 */

export async function enqueueJob(
  jobType: JobType,
  input: { url?: string; payload?: Prisma.InputJsonValue }
) {
  return prisma.ingestionJob.create({
    data: { jobType, inputUrl: input.url ?? null, inputPayload: input.payload ?? undefined, status: "queued" },
  });
}

export async function runJob(jobId: string): Promise<void> {
  const job = await prisma.ingestionJob.findUnique({ where: { id: jobId } });
  if (!job) return;
  await prisma.ingestionJob.update({ where: { id: jobId }, data: { status: "running", startedAt: new Date() } });

  try {
    let output: Prisma.InputJsonValue = {};
    let status: "succeeded" | "failed" | "needs_review" = "succeeded";

    if (job.jobType === "discovery") {
      const sourceKey = (job.inputPayload as { source?: string } | null)?.source ?? "";
      const candidates = await runDiscovery(sourceKey);
      // Ingest candidates that already have a likely official URL.
      const ingested = await ingestCandidates(candidates);
      output = { discovered: candidates.length, ingested } as Prisma.InputJsonValue;
      status = candidates.length === 0 ? "failed" : "succeeded";
    } else if (job.jobType === "fetch" || job.jobType === "extract" || job.jobType === "reverify") {
      if (!job.inputUrl) throw new Error("inputUrl required");
      const outcome = await ingestFromUrl(job.inputUrl);
      output = outcome as unknown as Prisma.InputJsonValue;
      status = outcome.ok ? (outcome.verificationStatus === "verified" ? "succeeded" : "needs_review") : "failed";
    } else {
      status = "succeeded";
    }

    await prisma.ingestionJob.update({
      where: { id: jobId },
      data: { status, outputPayload: output, finishedAt: new Date() },
    });
  } catch (err) {
    await prisma.ingestionJob.update({
      where: { id: jobId },
      data: { status: "failed", errorMessage: (err as Error).message, finishedAt: new Date() },
    });
  }
}

/** Enqueue + run immediately; returns the finished job. */
export async function runJobNow(jobType: JobType, input: { url?: string; payload?: Prisma.InputJsonValue }) {
  const job = await enqueueJob(jobType, input);
  await runJob(job.id);
  return prisma.ingestionJob.findUnique({ where: { id: job.id } });
}

async function ingestCandidates(candidates: DiscoveryCandidate[]): Promise<number> {
  let count = 0;
  for (const c of candidates) {
    // Only auto-ingest when discovery already surfaced a likely OFFICIAL URL
    // (e.g. a government case page). Secondary-source candidates (blogs/databases)
    // are left for an admin to attach an official source — we never ingest a blog
    // page as if it were official.
    if (!c.possible_official_url) continue;
    const outcome = await ingestFromUrl(c.possible_official_url, { settlementName: c.candidate_title });
    if (outcome.ok) count++;
  }
  return count;
}
