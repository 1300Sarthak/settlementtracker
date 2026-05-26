/**
 * Reminder dispatcher (plan Phase 4/14). Finds reminders that are due and not yet
 * sent, and marks them sent. The MVP has no email provider wired, so "sending" =
 * logging + stamping sentAt; the tracker surfaces them in-app. Swap the log for
 * Resend/SendGrid later. Run: `npm run reminders` (cron-friendly).
 */
import { PrismaClient } from "../src/generated/prisma";
import { dueReminders } from "../src/lib/reminders";

const prisma = new PrismaClient();

async function main() {
  const now = new Date();
  const reminders = await prisma.reminder.findMany({
    where: { sentAt: null },
    include: { settlement: { select: { title: true, claimDeadline: true } } },
  });

  const due = dueReminders(reminders, now);
  if (due.length === 0) {
    console.log("No reminders due.");
    return;
  }

  for (const r of due) {
    // MVP: log instead of emailing. The tracker shows these as "sent".
    console.log(
      `[reminder] "${r.settlement.title}" — deadline ${r.settlement.claimDeadline?.toISOString().slice(0, 10) ?? "n/a"}`
    );
    await prisma.reminder.update({ where: { id: r.id }, data: { sentAt: now } });
  }
  console.log(`Marked ${due.length} reminder(s) as sent.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
