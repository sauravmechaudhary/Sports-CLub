import { z } from "zod";

import { MAX_RANGE_DAYS } from "./class-groups";
import {
  checkboxField,
  dateField,
  idField,
  idListField,
  optionalDateField,
  optionalIdField,
  optionalText,
  optionalTimeField,
  timeField,
} from "./shared";

export const SESSION_STATUSES = ["SCHEDULED", "CANCELLED"];

/** What "remove" does to the matching sessions (admin calendar, by weekday). */
export const BULK_REMOVE_MODES = ["delete", "cancel"];

const weekdaysField = idListField
  .refine((days) => days.length > 0, "weekdayRequired")
  .refine((days) => days.every((day) => /^[1-7]$/.test(day)), "invalid");

/** Add weekly times and their sessions on the chosen weekdays for one group. */
export const bulkAddSchema = z
  .object({
    classGroupId: idField,
    weekdays: weekdaysField,
    startTime: timeField,
    endTime: timeField,
    from: dateField,
    to: dateField,
    instructorId: optionalIdField,
  })
  // "HH:mm" and "YYYY-MM-DD" strings compare correctly as plain text.
  .refine((values) => values.endTime > values.startTime, {
    path: ["endTime"],
    error: "endAfterStart",
  })
  .refine((values) => values.to >= values.from, {
    path: ["to"],
    error: "dateRange",
  })
  .refine(
    (values) =>
      (Date.parse(values.to) - Date.parse(values.from)) / 86_400_000 <=
      MAX_RANGE_DAYS,
    { path: ["to"], error: "rangeTooLong" },
  );

/**
 * Delete or cancel every session on the chosen weekdays (empty `to` = no end date).
 * startTime / endTime (optional): only sessions that start at or after startTime and
 * end by endTime.
 */
export const bulkRemoveSchema = z
  .object({
    weekdays: weekdaysField,
    classGroupId: optionalIdField,
    startTime: optionalTimeField,
    endTime: optionalTimeField,
    from: dateField,
    to: optionalDateField,
    mode: z.enum(BULK_REMOVE_MODES, { error: "required" }),
    endSchedule: checkboxField,
  })
  .refine(
    (values) =>
      !values.startTime || !values.endTime || values.endTime > values.startTime,
    { path: ["endTime"], error: "endAfterStart" },
  )
  .refine((values) => !values.to || values.to >= values.from, {
    path: ["to"],
    error: "dateRange",
  });

export const sessionSchema = z
  .object({
    date: dateField,
    startTime: timeField,
    endTime: timeField,
    instructorId: optionalIdField,
    note: optionalText(500),
    isPublic: checkboxField.transform((hidden) => !hidden),
  })
  .refine((session) => session.endTime > session.startTime, {
    path: ["endTime"],
    error: "endAfterStart",
  });

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Filters in the URL of the admin session list. Invalid values are ignored. */
export const sessionFilterSchema = z.object({
  from: z.string().regex(DATE).optional().catch(undefined),
  to: z.string().regex(DATE).optional().catch(undefined),
  groupId: z.string().min(1).optional().catch(undefined),
  status: z.enum(SESSION_STATUSES).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
});

/** Query string of GET /calendar/events (FullCalendar sends start and end). */
export const calendarQuerySchema = z
  .object({
    start: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
    end: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
    disciplineId: z.string().min(1).optional(),
    levelId: z.string().min(1).optional(),
    instructorId: z.string().min(1).optional(),
  })
  // No calendar view spans more than ~6 weeks; this stops huge requests.
  .refine(
    (query) =>
      Date.parse(query.end) - Date.parse(query.start) <= 100 * 86_400_000,
  );
