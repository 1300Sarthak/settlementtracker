/**
 * Re-verification / closing pass (plan Phase 4 steps 11-12). Marks open settlements
 * whose claim deadline has passed as `closed`. In a fuller build this would also
 * re-fetch and re-extract official pages on a schedule; for the MVP it does the
 * deterministic part: closing elapsed settlements. Run: `npm run reverify`.
 */
import { PrismaClient } from "../src/generated/prisma";
import { effectiveStatus } from "../src/lib/dates";
import { toView } from "../src/lib/settlements";

const prisma = new PrismaClient();

async function main() {
  const now = new Date();
  const open = await prisma.settlement.findMany({
    where: { status: { in: ["open", "pending", "unknown"] } },
  });

  let closed = 0;
  for (const s of open) {
    if (effectiveStatus(toView(s), now) === "closed") {
      await prisma.settlement.update({ where: { id: s.id }, data: { status: "closed" } });
      closed++;
      console.log(`[closed] ${s.title} (deadline ${s.claimDeadline?.toISOString().slice(0, 10)})`);
    }
  }
  console.log(`Re-verify complete. Closed ${closed} settlement(s) with elapsed deadlines.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
