import { Link } from "react-router";

import { cx } from "@/lib/cx";

const VARIANTS = {
  primary: "bg-brand-700 text-white hover:bg-brand-800",
  secondary:
    "border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100",
  danger: "bg-red-700 text-white hover:bg-red-800",
  ghost: "text-neutral-800 hover:bg-neutral-100",
};

// Both sizes are at least 44px tall so they are easy to tap on a phone.
const SIZES = {
  md: "min-h-11 px-4 text-sm",
  sm: "min-h-11 px-3 text-sm",
};

/** variant: "primary" | "secondary" | "danger" | "ghost"; size: "md" | "sm" */
export function buttonClasses(variant = "primary", size = "md") {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700",
    "disabled:cursor-not-allowed disabled:opacity-60",
    VARIANTS[variant],
    SIZES[size],
  );
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={cx(buttonClasses(variant, size), className)}
      {...props}
    />
  );
}

/** A link that looks like a button. `href` is a path inside the app. */
export function LinkButton({
  variant = "secondary",
  size,
  className,
  href,
  ...props
}) {
  return (
    <Link
      to={href}
      className={cx(buttonClasses(variant, size), className)}
      {...props}
    />
  );
}
