import { z } from "zod";

import { optionalText, passwordField, phoneField } from "./shared";

export const contactInfoSchema = z.object({
  phone: phoneField,
  emergencyContact: optionalText(300),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ error: "required" }).min(1, "required"),
    newPassword: passwordField,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    error: "passwordsDontMatch",
  });
