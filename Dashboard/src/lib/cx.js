/** Joins CSS class names, skipping empty values: cx("a", isOn && "b") → "a b" or "a". */
export function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}
