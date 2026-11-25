import { cx } from "@/lib/cx";

/**
 * The club logo: a gold circle with a line through it (a sword seen from the front).
 * The same mark as on the public website (frontend/src/components/Logo.jsx).
 */
export function Logo({ className }) {
  return (
    <span
      aria-hidden
      className={cx(
        "relative size-6 flex-none rounded-full border-[3px] border-brand-500",
        "after:absolute after:inset-y-[-3px] after:left-1/2 after:w-[3px] after:-translate-x-1/2 after:bg-brand-500",
        className,
      )}
    />
  );
}
