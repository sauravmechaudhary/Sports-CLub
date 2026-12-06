import { Bell } from "lucide-react";
import { useTranslations } from "use-intl";

import { useNotifications } from "@/context/NotificationContext";
import { cx } from "@/lib/cx";

export function NotificationBell({
  tone = "light",
  open = false,
  panelId,
  onToggle,
  buttonRef,
}) {
  const t = useTranslations("Notifications");
  const { enabled, unreadCount } = useNotifications();

  if (!enabled) return null;

  const dark = tone === "dark";
  const hasUnread =
    typeof unreadCount === "number" && unreadCount > 0;

  const actionLabel = t(open ? "close" : "open");

  const label = hasUnread
    ? `${actionLabel}. ${t("unreadLabel", {
        count: unreadCount,
      })}`
    : actionLabel;

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      title={label}
      className={cx(
        "relative inline-flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
        dark
          ? "text-white hover:bg-white/10 focus-visible:outline-brand-500"
          : "border border-neutral-300 bg-white text-navy hover:bg-neutral-100 focus-visible:outline-brand-700",
        open && (dark ? "bg-white/10" : "bg-brand-50"),
      )}
    >
      <Bell aria-hidden="true" className="size-5" />

      {hasUnread && (
        <span
          aria-hidden="true"
          className={cx(
            "absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none",
            "bg-brand-500 text-ink ring-2",
            dark ? "ring-navy" : "ring-white",
          )}
        >
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </button>
  );
}
