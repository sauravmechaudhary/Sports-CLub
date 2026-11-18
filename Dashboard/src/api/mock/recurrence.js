import { Temporal } from "temporal-polyfill";

import { clubTimeToUtc } from "@/lib/time";

/**
 * Lists every occurrence of a weekly slot between `from` and `to` (both inclusive,
 * "YYYY-MM-DD"). Only dates inside the slot's own validFrom/validUntil are included.
 *
 * slot: { weekday (1 = Monday … 7 = Sunday), startTime, endTime, validFrom, validUntil }
 *
 * Times are converted from Helsinki to UTC per date, so a class at 18:00 stays at 18:00
 * local time across daylight saving time changes. A real backend must do the same.
 */
export function expandWeeklySlot(slot, from, to) {
  // ISO dates compare correctly as plain strings.
  const rangeStart = from > slot.validFrom ? from : slot.validFrom;
  const rangeEnd =
    slot.validUntil !== null && slot.validUntil < to ? slot.validUntil : to;
  if (rangeStart > rangeEnd) return [];

  const start = Temporal.PlainDate.from(rangeStart);
  const end = Temporal.PlainDate.from(rangeEnd);
  const daysUntilWeekday = (slot.weekday - start.dayOfWeek + 7) % 7;

  const occurrences = [];
  for (
    let date = start.add({ days: daysUntilWeekday });
    Temporal.PlainDate.compare(date, end) <= 0;
    date = date.add({ weeks: 1 })
  ) {
    const day = date.toString();
    occurrences.push({
      occurrenceDate: day,
      startsAt: clubTimeToUtc(day, slot.startTime).toISOString(),
      endsAt: clubTimeToUtc(day, slot.endTime).toISOString(),
    });
  }
  return occurrences;
}

/**
 * Creates sessions for the given rules between `from` and `to`. Running it again for
 * the same dates skips occurrences that already have a session (same rule + date), even
 * ones an admin has since moved, re-staffed or cancelled.
 */
export function generateSessions(db, rules, from, to, newId) {
  const taken = new Set(
    db.sessions
      .filter((s) => s.recurrenceRuleId)
      .map((s) => `${s.recurrenceRuleId}|${s.occurrenceDate}`),
  );
  let created = 0;
  let skipped = 0;
  for (const rule of rules) {
    for (const occurrence of expandWeeklySlot(rule, from, to)) {
      if (taken.has(`${rule.id}|${occurrence.occurrenceDate}`)) {
        skipped++;
        continue;
      }
      db.sessions.push({
        id: newId("ses"),
        classGroupId: rule.classGroupId,
        recurrenceRuleId: rule.id,
        occurrenceDate: occurrence.occurrenceDate,
        startsAt: occurrence.startsAt,
        endsAt: occurrence.endsAt,
        instructorId: rule.instructorId,
        status: "SCHEDULED",
        note: null,
      });
      created++;
    }
  }
  return { created, skipped };
}
