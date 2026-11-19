import { z } from "zod";

import { MAX_RANGE_DAYS } from "./class-groups";

export const EXPORT_DATASETS = [
  "members",
  "instructors",
  "admins",
  "classGroups",
  "enrollments",
  "sessions",
];
export const EXPORT_FORMATS = ["csv", "xml", "json"];

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const optionalDate = z
  .string()
  .optional()
  .transform((value) => value || undefined)
  .pipe(z.string().regex(DATE).optional());

/** Query string of GET /admin/export. `from`/`to` only apply to sessions. */
export const exportQuerySchema = z
  .object({
    dataset: z.enum(EXPORT_DATASETS),
    format: z.enum(EXPORT_FORMATS),
    from: optionalDate,
    to: optionalDate,
  })
  .refine((query) => !query.from || !query.to || query.to >= query.from, {
    path: ["to"],
    error: "dateRange",
  })
  .refine(
    (query) =>
      !query.from ||
      !query.to ||
      (Date.parse(query.to) - Date.parse(query.from)) / 86_400_000 <=
        MAX_RANGE_DAYS,
    { path: ["to"], error: "rangeTooLong" },
  );
