import { z } from "zod";

import {
  emailField,
  optionalDateField,
  optionalText,
  phoneField,
  requiredText,
} from "./shared";

export const ROLES = ["ADMIN", "INSTRUCTOR", "MEMBER"];
export const USER_STATUSES = ["PENDING", "ACTIVE", "PAUSED", "REMOVED"];

export const personDetailsSchema = z.object({
  firstName: requiredText(100),
  lastName: requiredText(100),
  email: emailField,
  phone: phoneField,
  dateOfBirth: optionalDateField,
  emergencyContact: optionalText(300),
});

export const createPersonSchema = personDetailsSchema.extend({
  role: z.enum(ROLES, { error: "required" }),
});

export const changeRoleSchema = z.object({
  role: z.enum(ROLES, { error: "required" }),
});

/** Filters in the URL of the people list. Invalid values are ignored instead of failing. */
export const peopleFilterSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  role: z.enum(ROLES).optional().catch(undefined),
  status: z.enum(USER_STATUSES).optional().catch(undefined),
  disciplineId: z.string().min(1).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
});
