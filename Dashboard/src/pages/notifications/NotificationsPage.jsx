import {
  useEffect,
  useRef,
  useState,
} from "react";
import {
  useNavigate,
  useSearchParams,
} from "react-router";
import { useTranslations } from "use-intl";

import { notificationsApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import { usePageTitle } from "@/hooks/usePageTitle";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";

import { NotificationItem } from "@/components/notifications/NotificationPanel";
import { getDestination } from "@/components/notifications/notificationDestination";

const STATUSES = ["all", "unread", "read"];
const PAGE_SIZE = 20;

export function NotificationsPage() {
  const t = useTranslations("Notifications");
  const { user } = useAuth();

  const {
    enabled,
    unreadCount,
    mutating,
    revision,
    refreshRevision,
    markRead,
    markUnread,
    markAllRead,
  } = useNotifications();

  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const requestedStatus = params.get("status");
  const status = STATUSES.includes(requestedStatus)
    ? requestedStatus
    : "all";

  const rawPage = Number(params.get("page") || 1);
  const page =
    Number.isSafeInteger(rawPage) && rawPage > 0
      ? Math.min(rawPage, 100000)
      : 1;

  const [result, setResult] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);

  const actionRef = useRef(false);
  const generationRef = useRef(0);

  const userId = user?.id;
  const queryKey = JSON.stringify([
    userId, status, page,
  ]);

  const data = result?.key === queryKey
    ? result.data
    : null;

  usePageTitle(t("title"));

  useEffect(() => {
    generationRef.current += 1;

    return () => {
      generationRef.current += 1;
    };
  }, [userId, status, page]);

  useEffect(() => {
    if (!enabled || !userId) return;

    const controller = new AbortController();
    let active = true;

    setLoadError(false);

    async function load() {
      try {
        const response = await notificationsApi.list(
          { page, limit: PAGE_SIZE, status },
          {
            expectedUserId: userId,
            signal: controller.signal,
          },
        );

        if (!active) return;

        setResult({
          key: queryKey,
          data: response,
        });
      } catch {
        if (!active || controller.signal.aborted) return;

        setResult(null);
        setLoadError(true);
      }
    }

    void load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    enabled,
    userId,
    page,
    status,
    queryKey,
    revision,
    refreshRevision,
    retry,
  ]);

  useEffect(() => {
    if (!data) return;

    const lastPage = Math.max(
      1,
      data.pagination.totalPages,
    );

    if (page > lastPage) {
      setParams(
        {
          ...(status !== "all" ? { status } : {}),
          ...(lastPage > 1
            ? { page: String(lastPage) }
            : {}),
        },
        { replace: true },
      );
    }
  }, [data, page, status, setParams]);

  function changeFilter(value) {
    setActionError(false);
    setParams(
      value === "all" ? {} : { status: value },
    );
  }

  async function performAction(action, destination) {
    if (mutating || actionRef.current) return;

    actionRef.current = true;
    setBusy(true);
    setActionError(false);

    const generation = generationRef.current;

    try {
      const succeeded = await action();

      if (generationRef.current !== generation) return;

      if (!succeeded) {
        setActionError(true);
        return;
      }

      if (destination) {
        navigate(destination);
      }
    } catch {
      if (generationRef.current === generation) {
        setActionError(true);
      }
    } finally {
      actionRef.current = false;
      setBusy(false);
    }
  }

  function selectNotification(notification) {
    if (busy || mutating) return;

    const destination = getDestination(
      notification,
      user.role,
    );

    if (notification.read_at) {
      navigate(destination);
      return;
    }

    void performAction(
      () => markRead(notification.id),
      destination,
    );
  }

  const disabled = busy || mutating;
  const notifications = data?.notifications ?? [];

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("intro")}
        actions={
          enabled ? (
            <Button
              disabled={disabled || !(unreadCount > 0)}
              onClick={() => void performAction(markAllRead)}
            >
              {t("markAllRead")}
            </Button>
          ) : null
        }
      />

      {!enabled ? (
        <EmptyState>{t("unavailable")}</EmptyState>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            {typeof unreadCount === "number" && (
              <Badge tone={unreadCount > 0 ? "amber" : "neutral"}>
                {t("unreadLabel", { count: unreadCount })}
              </Badge>
            )}

            {data && (
              <span className="text-sm text-neutral-600">
                {t("totalCount", {
                  count: data.pagination.total,
                })}
              </span>
            )}
          </div>

          <label className="mb-4 flex max-w-xs flex-col gap-1 text-sm font-medium">
            {t("filter")}

            <select
              value={status}
              disabled={disabled}
              onChange={(event) =>
                changeFilter(event.target.value)
              }
              className="min-h-11 rounded-lg border border-neutral-300 bg-white px-3"
            >
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(value)}
                </option>
              ))}
            </select>
          </label>

          {actionError && (
            <p
              role="alert"
              className="mb-4 text-sm text-red-700"
            >
              {t("actionError")}
            </p>
          )}

          {loadError ? (
            <div
              role="alert"
              className="rounded-xl border border-neutral-200 bg-white p-5"
            >
              <p className="mb-3 text-sm text-red-700">
                {t("loadError")}
              </p>

              <Button
                variant="secondary"
                onClick={() => {
                  setLoadError(false);
                  setRetry((value) => value + 1);
                }}
              >
                {t("retry")}
              </Button>
            </div>
          ) : !data ? (
            <p
              role="status"
              className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-600"
            >
              {t("loading")}
            </p>
          ) : notifications.length === 0 ? (
            <EmptyState>
              {t(status === "all" ? "empty" : "noMatching")}
            </EmptyState>
          ) : (
            <ul className="divide-y divide-neutral-200 overflow-hidden rounded-xl border border-neutral-200 bg-white">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <NotificationItem
                    notification={notification}
                    onSelect={selectNotification}
                    disabled={disabled}
                  />

                  <div className="flex justify-end px-4 pb-3 pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={disabled}
                      onClick={() =>
                        void performAction(() =>
                          notification.read_at
                            ? markUnread(notification.id)
                            : markRead(notification.id),
                        )
                      }
                    >
                      {t(
                        notification.read_at
                          ? "markUnread"
                          : "markRead",
                      )}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {data && (
            <Pagination
              page={data.pagination.page}
              pageCount={data.pagination.totalPages}
              basePath="/notifications"
              params={{
                status: status === "all" ? "" : status,
              }}
            />
          )}
        </>
      )}
    </>
  );
}
