import { cx } from "@/lib/cx";

const TONES = {
  neutral: "bg-neutral-100 text-neutral-800",
  green: "bg-green-100 text-green-900",
  amber: "bg-amber-100 text-amber-900",
  red: "bg-red-100 text-red-900",
  blue: "bg-blue-100 text-blue-900",
};

/** tone: "neutral" | "green" | "amber" | "red" | "blue" */
export function Badge({ tone = "neutral", children }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

export const USER_STATUS_TONE = {
  PENDING: "amber",
  ACTIVE: "green",
  PAUSED: "blue",
  REMOVED: "red",
};

export const SESSION_STATUS_TONE = {
  SCHEDULED: "green",
  CANCELLED: "red",
};
