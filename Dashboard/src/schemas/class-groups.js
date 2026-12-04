import { z } from "zod";

import {
  checkboxField,
  dateField,
  idField,
  idListField,
  optionalDateField,
  optionalIdField,
  optionalText,
  requiredText,
  timeField,
} from "./shared";

/** The longest date range sessions can be generated or exported for in one go. */
export const MAX_RANGE_DAYS = 366;

function daysBetween(from, to) {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000;
}

export const classGroupSchema = z.object({
  name: requiredText(120),
  description: optionalText(1000),
  location: requiredText(200),
  disciplineId: idField,
  levelId: idField,
  isActive: checkboxField,
  isPublic: checkboxField,
});

export const addInstructorSchema = z.object({
  instructorId: idField,
});

export const memberSelectionSchema = z.object({
  memberIds: idListField.refine((ids) => ids.length > 0, "selectAtLeastOne"),
});

export const recurrenceRuleSchema = z
  .object({
    weekdays: idListField
      .refine((days) => days.length > 0, "weekdayRequired")
      .refine((days) => days.every((day) => /^[1-7]$/.test(day)), "invalid"),
    startTime: timeField,
    endTime: timeField,
    validFrom: dateField,
    validUntil: optionalDateField,
    instructorId: optionalIdField,
  })
  // "HH:mm" and "YYYY-MM-DD" strings compare correctly as plain text.
  .refine((rule) => rule.endTime > rule.startTime, {
    path: ["endTime"],
    error: "endAfterStart",
  })
  .refine((rule) => !rule.validUntil || rule.validUntil >= rule.validFrom, {
    path: ["validUntil"],
    error: "dateRange",
  });

export const dateRangeSchema = z
  .object({
    from: dateField,
    to: dateField,
  })
  .refine((range) => range.to >= range.from, {
    path: ["to"],
    error: "dateRange",
  })
  .refine((range) => daysBetween(range.from, range.to) <= MAX_RANGE_DAYS, {
    path: ["to"],
    error: "rangeTooLong",
  });
