import { z } from "zod";

import {
  emailField,
  idListField,
  passwordField,
  phoneField,
  requiredText,
} from "./shared";

export const loginSchema = z.object({
  email: emailField,
  password: z.string({ error: "required" }).min(1, "required"),
});

export const signUpSchema = z
  .object({
    firstName: requiredText(100),
    lastName: requiredText(100),
    email: emailField,
    phone: phoneField,
    password: passwordField,
    confirmPassword: z.string(),
    disciplineIds: idListField,
    gdprConsent: z.literal("on", { error: "consentRequired" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    error: "passwordsDontMatch",
  });

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, "required"),
    password: passwordField,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    error: "passwordsDontMatch",
  });
