import { z } from "zod";

// Reusable field schemas. Error messages are keys in the "Validation" section of
// messages/en.json, translated by translateIssues() in src/lib/validation.ts.
//
// The backend should apply the same rules (see API.md); these only give fast feedback
// in the browser.

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const PHONE_PATTERN = /^\+?[0-9 ()-]{6,30}$/;

function isRealDate(value) {
  return DATE_PATTERN.test(value) && !Number.isNaN(Date.parse(value));
}

export const requiredText = (max = 200) =>
  z.string({ error: "required" }).trim().min(1, "required").max(max, "tooLong");

/** Optional text: an empty field becomes null. */
export const optionalText = (max = 1000) =>
  z
    .string()
    .trim()
    .max(max, "tooLong")
    .optional()
    .transform((value) => value || null);

export const emailField = z
  .string({ error: "required" })
  .trim()
  .toLowerCase()
  .min(1, "required")
  .max(254, "tooLong")
  .pipe(z.email({ error: "email" }));

export const passwordField = z
  .string({ error: "required" })
  .min(8, "passwordTooShort")
  .max(128, "tooLong");

export const phoneField = z
  .string()
  .trim()
  .optional()
  .refine((value) => !value || PHONE_PATTERN.test(value), "phone")
  .transform((value) => value || null);

export const dateField = z
  .string({ error: "required" })
  .trim()
  .refine(isRealDate, "date");

export const optionalDateField = z
  .string()
  .trim()
  .optional()
  .refine((value) => !value || isRealDate(value), "date")
  .transform((value) => value || null);

export const timeField = z
  .string({ error: "required" })
  .regex(TIME_PATTERN, "time");

/** Optional time ("HH:mm"): an empty field becomes null. */
export const optionalTimeField = z
  .string()
  .optional()
  .refine((value) => !value || TIME_PATTERN.test(value), "time")
  .transform((value) => value || null);

export const idField = z.string({ error: "required" }).min(1, "required");

/** Optional select: "" (the "none" option) becomes null. */
export const optionalIdField = z
  .string()
  .optional()
  .transform((value) => value || null);

/** Checkbox lists: no boxes → [], one box → ["id"], several → ["id1", "id2"]. */
export const idListField = z.preprocess(
  (value) =>
    value === undefined ? [] : Array.isArray(value) ? value : [value],
  z.array(z.string().min(1)),
);

/** A single checkbox: browsers send "on" when it is checked and nothing otherwise. */
export const checkboxField = z
  .string()
  .optional()
  .transform((value) => value === "on" || value === "true");
