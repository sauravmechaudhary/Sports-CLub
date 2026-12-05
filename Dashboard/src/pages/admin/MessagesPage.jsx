import { ArrowLeft, Check, Mail, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { useFormatter, useTranslations } from "use-intl";

import { messagesApi } from "@/api/endpoints";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { Pagination } from "@/components/ui/Pagination";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";

const STATUSES = ["all", "unread", "read", "resolved"];
const TOPICS = ["general", "membership", "training"];

export function MessagesPage() {
  const t = useTranslations("Messages");
  const format = useFormatter();
  const [params, setParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const page = Math.max(1, Number(params.get("page")) || 1);
  const status = params.get("status") || "all";
  const topic = params.get("topic") || "";

  usePageTitle(t("title"));

  const {
    data,
    error,
    reload,
  } = useApi(
    () => messagesApi.list({ page, status, topic }),
    [page, status, topic],
  );

  const {
    data: unreadData,
    reload: reloadUnread,
  } = useApi(messagesApi.unreadCount, []);

  const messages = data?.messages ?? [];
  const selected = messages.find((item) => item.id === selectedId);

  function updateFilters(values) {
    setSelectedId(null);
    setParams({
      ...(values.status && values.status !== "all"
        ? { status: values.status }
        : {}),
      ...(values.topic ? { topic: values.topic } : {}),
    });
  }

  async function performAction(action) {
    if (!selected || busy) return;

    setBusy(true);
    setActionError("");

    try {
      await action(selected.id);
      setSelectedId(null);
      await Promise.all([reload(), reloadUnread()]);
    } catch {
      setActionError(t("actionError"));
    } finally {
      setBusy(false);
    }
  }

  function selectMessage(message) {
    setSelectedId(message.id);
  }

  function openEmailReply() {
    if (!selected) return;

    const subject = `Re: ${t(`topics.${selected.topic}`)}`;
    const body = t("replyBody", {
      name: selected.name,
      message: selected.message,
    });

    const params = new URLSearchParams({
      view: "cm",
      fs: "1",
      to: selected.email,
      su: subject,
      body,
    });

    const gmailUrl =
      `https://mail.google.com/mail/?${params.toString()}`;

    window.open(gmailUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Badge tone={unreadData?.unreadCount > 0 ? "amber" : "neutral"}>
          {t("unreadCount", {
            count: unreadData?.unreadCount ?? 0,
          })}
        </Badge>
        <span className="text-sm text-neutral-600">
          {t("totalCount", { count: data?.pagination.total ?? 0 })}
        </span>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("status")}
          <select
            className="min-h-11 rounded-lg border border-neutral-300 bg-white px-3"
            value={status}
            onChange={(event) =>
              updateFilters({ status: event.target.value, topic })
            }
          >
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`statuses.${value}`)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("topic")}
          <select
            className="min-h-11 rounded-lg border border-neutral-300 bg-white px-3"
            value={topic}
            onChange={(event) =>
              updateFilters({ status, topic: event.target.value })
            }
          >
            <option value="">{t("allTopics")}</option>
            {TOPICS.map((value) => (
              <option key={value} value={value}>
                {t(`topics.${value}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!data ? (
        <PageStatus error={error} onRetry={reload} />
      ) : messages.length === 0 ? (
        <EmptyState>{t("empty")}</EmptyState>
      ) : (
        <div className="grid min-h-[480px] gap-4 lg:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.4fr)]">
          <section
            className={`overflow-hidden rounded-xl border border-neutral-200 bg-white ${
              selected ? "hidden lg:block" : ""
            }`}
          >
            <div className="border-b border-neutral-200 px-4 py-3">
              <h2 className="font-semibold">{t("inbox")}</h2>
            </div>

            <ul className="divide-y divide-neutral-200">
              {messages.map((message) => {
                const active = selectedId === message.id;
                const unread = !message.read_at;
                const resolved = Boolean(message.resolved_at);

                return (
                  <li key={message.id}>
                    <button
                      type="button"
                      onClick={() => selectMessage(message)}
                      aria-pressed={active}
                      className={`w-full px-4 py-4 text-left transition-colors hover:bg-neutral-50 ${
                        active ? "bg-brand-50" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="truncate font-semibold">
                          {message.name}
                        </span>
                        {unread && (
                          <span className="mt-1 size-2 shrink-0 rounded-full bg-brand-600" />
                        )}
                      </div>

                      <p className="mt-1 truncate text-sm text-neutral-600">
                        {message.email}
                      </p>

                      <p className="mt-2 line-clamp-2 text-sm text-neutral-700">
                        {message.message}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <Badge tone={resolved ? "green" : unread ? "amber" : "neutral"}>
                          {t(resolved ? "statuses.resolved" : unread ? "statuses.unread" : "statuses.read")}
                        </Badge>
                        <time className="text-xs text-neutral-500">
                          {format.dateTime(new Date(message.created_at), "date")}
                        </time>
                      </div>

                      <p className="mt-2 text-xs text-neutral-500">
                        {t(`topics.${message.topic}`)}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section
            className={`min-w-0 rounded-xl border border-neutral-200 bg-white ${
              selected ? "" : "hidden lg:flex"
            } flex-col`}
          >
            {!selected ? (
              <div className="flex flex-1 items-center justify-center p-8 text-center">
                <div>
                  <Mail className="mx-auto mb-3 size-10 text-neutral-400" />
                  <p className="font-medium">{t("selectMessage")}</p>
                  <p className="mt-1 text-sm text-neutral-500">
                    {t("selectMessageHint")}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 p-4">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="lg:hidden"
                      onClick={() => setSelectedId(null)}
                    >
                      <ArrowLeft className="size-4" />
                      {t("back")}
                    </Button>
                    <h2 className="text-lg font-semibold">
                      {t("messageDetails")}
                    </h2>
                  </div>

                  <Badge tone={selected.resolved_at ? "green" : selected.read_at ? "neutral" : "amber"}>
                    {t(selected.resolved_at ? "statuses.resolved" : selected.read_at ? "statuses.read" : "statuses.unread")}
                  </Badge>
                </div>

                <div className="flex-1 space-y-5 p-5">
                  <div>
                    <h3 className="text-xl font-semibold">{selected.name}</h3>
                    <a
                      href={`mailto:${selected.email}`}
                      className="text-sm text-brand-700 underline"
                    >
                      {selected.email}
                    </a>
                  </div>

                  <dl className="grid gap-3 rounded-lg bg-neutral-50 p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-neutral-500">{t("topic")}</dt>
                      <dd className="mt-1 font-medium">
                        {t(`topics.${selected.topic}`)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-neutral-500">{t("received")}</dt>
                      <dd className="mt-1 font-medium">
                        {format.dateTime(new Date(selected.created_at), "dateTime")}
                      </dd>
                    </div>
                  </dl>

                  <div>
                    <h3 className="mb-2 font-semibold">{t("messageContent")}</h3>
                    <div className="min-h-32 whitespace-pre-wrap break-words rounded-lg border border-neutral-200 p-4 text-sm leading-relaxed">
                      {selected.message}
                    </div>
                  </div>

                  {selected.read_at && (
                    <p className="text-xs text-neutral-500">
                      {t("readAt", {
                        date: format.dateTime(new Date(selected.read_at), "dateTime"),
                      })}
                    </p>
                  )}

                  {selected.resolved_at && (
                    <p className="text-xs text-neutral-500">
                      {t("resolvedAt", {
                        date: format.dateTime(new Date(selected.resolved_at), "dateTime"),
                      })}
                    </p>
                  )}

                  {actionError && (
                    <p role="alert" className="text-sm text-red-700">
                      {actionError}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 border-t border-neutral-200 p-4">
                  <Button
                    variant="secondary"
                    onClick={openEmailReply}
                  >
                    <Mail className="size-4" />
                    {t("replyEmail")}
                  </Button>
                  {!selected.read_at && (
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => performAction(messagesApi.markRead)}
                    >
                      <Check className="size-4" />
                      {t("markRead")}
                    </Button>
                  )}

                  {!selected.resolved_at ? (
                    <Button
                      disabled={busy}
                      onClick={() => performAction(messagesApi.resolve)}
                    >
                      <Check className="size-4" />
                      {t("resolve")}
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => performAction(messagesApi.reopen)}
                    >
                      <RotateCcw className="size-4" />
                      {t("reopen")}
                    </Button>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {data && (
        <Pagination
          page={data.pagination.page}
          pageCount={data.pagination.totalPages}
          basePath="/admin/messages"
          params={{ status, topic }}
        />
      )}
    </>
  );
}
