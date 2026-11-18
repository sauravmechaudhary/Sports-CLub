import { z } from "zod";

import { optionalText, requiredText } from "./shared";

export const disciplineSchema = z.object({
  name: requiredText(100),
  description: optionalText(1000),
});

export const levelSchema = z.object({
  name: requiredText(100),
  sortOrder: z.coerce
    .number({ error: "invalid" })
    .int("invalid")
    .min(0, "invalid")
    .max(1000, "invalid"),
});
