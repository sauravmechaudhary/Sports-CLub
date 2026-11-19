/**
 * Converts FormData to a plain object that Zod can validate (and the API can receive).
 * A field that appears several times (e.g. checked checkboxes with the same name)
 * becomes an array.
 */
export function formDataToObject(formData) {
  const result = {};
  for (const key of new Set(formData.keys())) {
    const values = formData
      .getAll(key)
      .filter((value) => typeof value === "string");
    result[key] = values.length > 1 ? values : values[0];
  }
  return result;
}
