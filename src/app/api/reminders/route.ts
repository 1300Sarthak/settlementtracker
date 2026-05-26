import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/user";
import { reminderSchema } from "@/lib/schemas";
import { computeReminderDate } from "@/lib/reminders";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  const reminders = await prisma.reminder.findMany({
    where: { userId: user.id },
    include: { settlement: { select: { title: true, claimDeadline: true } } },
    orderBy: { reminderDate: "asc" },
  });
  return NextResponse.json({
    reminders: reminders.map((r) => ({
      id: r.id,
      settlementId: r.settlementId,
      title: r.settlement.title,
      reminderDate: r.reminderDate.toISOString(),
      sentAt: r.sentAt?.toISOString() ?? null,
    })),
  });
}

// POST /api/reminders — schedule a reminder. If reminderDate omitted by caller,
// default to 7 days before the settlement deadline.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = reminderSchema.partial({ reminderDate: true }).safeParse(body);
  if (!parsed.success || !parsed.data.settlementId) {
    return NextResponse.json({ error: "settlementId required" }, { status: 400 });
  }
  const user = await getCurrentUser();
  const settlement = await prisma.settlement.findUnique({
    where: { id: parsed.data.settlementId },
  });
  if (!settlement) return NextResponse.json({ error: "Settlement not found" }, { status: 404 });

  const date = parsed.data.reminderDate
    ? new Date(parsed.data.reminderDate)
    : computeReminderDate(settlement.claimDeadline, 7);
  if (!date) {
    return NextResponse.json(
      { error: "No reminder date and settlement has no deadline." },
      { status: 400 }
    );
  }

  const reminder = await prisma.reminder.create({
    data: {
      userId: user.id,
      settlementId: settlement.id,
      reminderDate: date,
      channel: "in_app",
    },
  });
  return NextResponse.json({ reminder: { id: reminder.id, reminderDate: reminder.reminderDate } });
}
