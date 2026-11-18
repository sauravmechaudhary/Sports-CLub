import { z } from "zod";

import { dateField, optionalIdField, optionalText, timeField } from "./shared";

export const SESSION_STATUSES = ["SCHEDULED", "CANCELLED"];

export const sessionSchema = z
  .object({
    date: dateField,
    startTime: timeField,
    endTime: timeField,
    instructorId: optionalIdField,
    note: optionalText(500),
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
