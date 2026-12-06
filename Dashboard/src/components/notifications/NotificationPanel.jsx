import {
  Bell,
  CalendarClock,
  CalendarX,
  CheckCircle,
  ClipboardList,
  XCircle,
} from "lucide-react";
import { useFormatter, useTranslations } from "use-intl";

import { useNotifications } from "@/context/NotificationContext";
import { cx } from "@/lib/cx";

const EVENTS = {
  ENROLLMENT_REQUESTED: {
    label: "enrollmentRequested",
    icon: ClipboardList,
  },
  ENROLLMENT_APPROVED: {
    label: "enrollmentApproved",
    icon: CheckCircle,
  },
  ENROLLMENT_REJECTED: {
    label: "enrollmentRejected",
    icon: XCircle,
  },
  SESSION_CANCELLED: {
    label: "sessionCancelled",
    icon: CalendarX,
  },
  SESSION_RESCHEDULED: {
    label: "sessionRescheduled",
    icon: CalendarClock,
  },
};

function formatDateTime(format, value) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return format.dateTime(date, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Helsinki",
  });
}

export function NotificationItem({
  notification,
  onSelect,
  disabled = false,
}) {
  const t = useTranslations("Notifications");
  const format = useFormatter();

  const event = EVENTS[notification.type];
  const Icon = event?.icon ?? Bell;
  const data = notification.data ?? {};
  const unread = !notification.read_at;

  const createdAt = formatDateTime(
    format,
    notification.created_at,
  );

  const startsAt = formatDateTime(
    format,
    data.startsAt,
  );

  const previousStartsAt = formatDateTime(
    format,
    data.previousStartsAt,
  );

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(notification)}
      className={cx(
        "flex w-full items-start gap-3 px-4 py-3 text-left",
        "transition-colors hover:bg-neutral-100",
        "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-700",
        "disabled:cursor-wait disabled:opacity-70",
        unread ? "bg-brand-50" : "bg-white",
      )}
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700">
        <Icon aria-hidden="true" className="size-5" />
      </span>

      <span className="min-w-0 flex-1">
        <span
          className={cx(
            "block break-words text-sm text-ink",
            unread ? "font-bold" : "font-semibold",
          )}
        >
          {t(event?.label ?? "unknownEvent")}
        </span>

        <span className="mt-0.5 block break-words text-sm text-neutral-700">
          {data.classGroupName || t("unknownGroup")}
        </span>

        {notification.type === "SESSION_RESCHEDULED" &&
          previousStartsAt && (
            <span className="mt-1 block text-xs text-neutral-600">
              {t("previousTime", {
                time: previousStartsAt,
              })}
            </span>
          )}

        {startsAt && (
          <span className="mt-1 block text-xs text-neutral-700">
            {notification.type === "SESSION_RESCHEDULED"
              ? t("newTime", { time: startsAt })
              : startsAt}
          </span>
        )}

        {createdAt && (
          <span className="mt-1 block text-xs text-neutral-500">
            {createdAt}
          </span>
        )}

        {unread && (
          <span className="sr-only">{t("unread")}</span>
        )}
      </span>

      {unread && (
        <span
          aria-hidden="true"
          className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500"
        />
      )}
    </button>
  );
}

export function NotificationPanel({
  id,
  onSelect,
  onViewAll,
}) {
  const t = useTranslations("Notifications");

  const {
    notifications,
    unreadCount,
    loading,
    error,
    mutating,
    refresh,
    markAllRead,
  } = useNotifications();

  return (
    <section
      id={id}
      aria-label={t("title")}
      className="overflow-hidden rounded-xl border border-neutral-200 bg-white text-ink shadow-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3">
        <h2 className="text-base font-bold">
          {t("title")}
        </h2>

        <button
          type="button"
          disabled={mutating || !(unreadCount > 0)}
          onClick={() => void markAllRead()}
          className="min-h-11 rounded-md text-xs font-semibold text-brand-700 hover:underline disabled:opacity-50"
        >
          {t("markAllRead")}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="border-b border-neutral-200 px-4 py-3 text-sm text-red-700"
        >
          <p>{t("loadError")}</p>
          <button
            type="button"
            disabled={loading || mutating}
            onClick={() => void refresh()}
            className="min-h-11 font-semibold underline"
          >
            {t("retry")}
          </button>
        </div>
      )}

      <div
        aria-busy={loading}
        className="max-h-[50dvh] divide-y divide-neutral-200 overflow-y-auto overscroll-contain"
      >
        {notifications.length > 0 ? (
          notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onSelect={onSelect}
              disabled={mutating}
            />
          ))
        ) : loading ? (
          <p
            role="status"
            className="px-4 py-8 text-center text-sm text-neutral-600"
          >
            {t("loading")}
          </p>
        ) : !error ? (
          <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
            <Bell
              aria-hidden="true"
              className="size-8 text-neutral-400"
            />
            <p className="text-sm text-neutral-600">
              {t("empty")}
            </p>
          </div>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onViewAll}
        disabled={!onViewAll}
        className="min-h-11 w-full border-t border-neutral-200 px-4 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50"
      >
        {t("viewAll")}
      </button>
    </section>
  );
}
