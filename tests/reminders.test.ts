import { describe, it, expect } from "vitest";
import { computeReminderDate, dueReminders } from "@/lib/reminders";

describe("computeReminderDate", () => {
  it("computes a date N days before the deadline", () => {
    const d = computeReminderDate("2026-07-08", 7);
    expect(d?.toISOString().slice(0, 10)).toBe("2026-07-01");
  });

  it("returns null when there is no deadline", () => {
    expect(computeReminderDate(null)).toBeNull();
  });
});

describe("dueReminders", () => {
  const now = new Date("2026-05-25T00:00:00Z");
  it("returns only unsent reminders whose date has arrived", () => {
    const due = dueReminders(
      [
        { id: "a", reminderDate: "2026-05-20" }, // past, unsent -> due
        { id: "b", reminderDate: "2026-06-01" }, // future -> not due
        { id: "c", reminderDate: "2026-05-20", sentAt: "2026-05-20" }, // already sent
      ],
      now
    );
    expect(due.map((r) => r.id)).toEqual(["a"]);
  });
});
