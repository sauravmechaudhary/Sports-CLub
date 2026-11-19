/**
 * Turns Zod issues into translated messages per field.
 *
 * Schemas in src/schemas use keys from the "Validation" section of src/i18n/en.json as
 * their error messages (e.g. "required"). Zod's own built-in messages fall back to the
 * generic "invalid" text. `t` is useTranslations("Validation").
 *
 * Returns { fieldName: ["message", …] }.
 */
export function translateIssues(error, t) {
  const fieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path.length > 0 ? String(issue.path[0]) : "form";
    const message = t.has(issue.message) ? t(issue.message) : t("invalid");
    (fieldErrors[field] ??= []).push(message);
  }
  return fieldErrors;
}
