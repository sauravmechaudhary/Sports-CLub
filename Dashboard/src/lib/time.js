import { Temporal } from "temporal-polyfill";

/**
 * The club's time zone. Times are always shown in this zone, whatever time zone the
 * viewer's device uses.
 */
export const CLUB_TIME_ZONE = "Europe/Helsinki";

/** Converts a Helsinki date ("2026-11-02") and wall-clock time ("18:00") to a UTC Date. */
export function clubTimeToUtc(date, time) {
  const zoned = Temporal.PlainDateTime.from(`${date}T${time}`).toZonedDateTime(
    CLUB_TIME_ZONE,
  );
  return new Date(zoned.epochMilliseconds);
}

/** Converts a UTC instant (Date or ISO string) to the Helsinki date and time. */
export function utcToClubTime(instant) {
  const zoned = Temporal.Instant.fromEpochMilliseconds(
    new Date(instant).getTime(),
  ).toZonedDateTimeISO(CLUB_TIME_ZONE);
  return {
    date: zoned.toPlainDate().toString(),
    time: zoned.toPlainTime().toString({ smallestUnit: "minute" }),
  };
}

/** Today's date in Helsinki as "YYYY-MM-DD". */
export function todayInClubTime() {
  return Temporal.Now.plainDateISO(CLUB_TIME_ZONE).toString();
}

/** ISO weekday number as a key of the "Weekdays" messages: 1 → "1" (Monday). */
export function weekdayKey(weekday) {
  return String(weekday);
}

/** ISO weekday (1 = Monday … 7 = Sunday) of a "YYYY-MM-DD" date. */
export function weekdayOf(date) {
  return Temporal.PlainDate.from(date).dayOfWeek;
}

/** Adds (or with a negative number, subtracts) days from a "YYYY-MM-DD" date. */
export function addDays(date, days) {
  return Temporal.PlainDate.from(date).add({ days }).toString();
}

/** The Monday of the week that contains the given "YYYY-MM-DD" date. */
export function startOfWeek(date) {
  const plain = Temporal.PlainDate.from(date);
  return plain.subtract({ days: plain.dayOfWeek - 1 }).toString();
}

/** First and last day of the month that contains the given "YYYY-MM-DD" date. */
export function startOfMonth(date) {
  return Temporal.PlainDate.from(date).with({ day: 1 }).toString();
}

export function endOfMonth(date) {
  const plain = Temporal.PlainDate.from(date);
  return plain.with({ day: plain.daysInMonth }).toString();
}

/**
 * Date-only values (dateOfBirth, validFrom, …) travel as "YYYY-MM-DD" strings. This turns
 * one into midnight UTC so it can be passed to format.dateTime(value, "date"); Helsinki
 * is ahead of UTC, so the formatted day is always the same as the string's.
 */
export function dateOnlyToDate(value) {
  return new Date(`${value}T00:00:00.000Z`);
}
