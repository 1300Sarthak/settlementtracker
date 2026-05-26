/**
 * Re-verification pass (plan Phase 15). Re-checks links, deadlines, and official-
 * source content for public/open listings that are due, flipping anything that
 * looks off to needs_review (and pulling it from public view). Run: `npm run reverify`
 * (cron-friendly). Network-dependent; safe to run repeatedly.
 */
import { reverifyDue } from "../src/lib/ingestion/reverify";
import { prisma } from "../src/lib/db";

async function main() {
  const results = await reverifyDue(new Date());
  if (results.length === 0) {
    console.log("Re-verify: no listings due.");
    return;
  }
  let changed = 0;
  for (const r of results) {
    if (r.changes.length > 0) {
      changed++;
      console.log(`[${r.verificationStatus}] ${r.settlementId}: ${r.changes.join("; ")}`);
    }
  }
  console.log(`Re-verify complete. Checked ${results.length}, changed ${changed}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
