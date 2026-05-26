import { normalizeDate } from "@/lib/dates";

/**
 * Reminder scheduling (plan Phase 14). Pure helpers; the actual sending/listing
 * lives in scripts/send-reminders.ts and the tracker. MVP "sends" reminders by
 * marking them due in-app (no email provider wired yet).
 */

/** Compute a reminder date `daysBefore` a deadline, or null if no deadline. */
export function computeReminderDate(
  deadline: Date | string | null | undefined,
  daysBefore = 7
): Date | null {
  const d = normalizeDate(deadline);
  if (!d) return null;
  return new Date(d.getTime() - daysBefore * 24 * 60 * 60 * 1000);
}

export interface ReminderLike {
  id?: string;
  reminderDate: Date | string;
  sentAt?: Date | string | null;
}

/** Reminders that are due (date reached) and not yet sent. */
export function dueReminders<T extends ReminderLike>(reminders: T[], now: Date = new Date()): T[] {
  return reminders.filter((r) => {
    if (r.sentAt) return false;
    const d = normalizeDate(r.reminderDate);
    return d !== null && d.getTime() <= now.getTime();
  });
}
