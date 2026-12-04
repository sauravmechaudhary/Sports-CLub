import { useState } from "react";
import { useParams } from "react-router";
import { useLocale, useTranslations } from "use-intl";
import {
  CalendarCheck,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { teachingApi } from "@/api/endpoints";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";

const PAGE_SIZE = 25;
const TIME_ZONE = "Europe/Helsinki";

function formatSession(session, locale) {
  const start = new Date(session.startsAt);
  const end = new Date(session.endsAt);

  const dateFormatter = new Intl.DateTimeFormat(
    locale,
    {
      timeZone: TIME_ZONE,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }
  );

  const timeFormatter = new Intl.DateTimeFormat(
    locale,
    {
      timeZone: TIME_ZONE,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }
  );

  const startDate = dateFormatter.format(start);
  const endDate = dateFormatter.format(end);

  const startTime = timeFormatter.format(start);
  const endTime = timeFormatter.format(end);

  return {
    date: startDate,
    time:
      startDate === endDate
        ? `${startTime} – ${endTime}`
        : `${startTime} – ${endDate}, ${endTime}`,
  };
}

export function AttendanceSessionsPage() {
  const { groupId } = useParams();

  return (
    <AttendanceSessionsContent
      key={groupId}
      groupId={groupId}
    />
  );
}

function AttendanceSessionsContent({ groupId }) {
  const t = useTranslations("Attendance");
  const locale = useLocale();

  usePageTitle(t("sessionsTitle"));

  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);

  const groupRequest = useApi(
    () => teachingApi.participants(groupId),
    [groupId, version]
  );

  const sessionsRequest = useApi(
    () =>
      teachingApi.attendanceSessions(groupId, {
        page,
        pageSize: PAGE_SIZE,
      }),
    [groupId, page, version]
  );

  const group = groupRequest.data;
  const sessions = sessionsRequest.data;

  const error =
    groupRequest.error || sessionsRequest.error;

  function refresh() {
    setVersion((previous) => previous + 1);
  }

  if (error || !group || !sessions) {
    return (
      <PageStatus
        error={error}
        onRetry={refresh}
      />
    );
  }

  const totalPages = Math.max(
    1,
    sessions.totalPages
  );

  return (
    <>
      <PageHeader
        title={t("sessionsTitle")}
        description={
          <div className="space-y-1">
            <p className="font-semibold text-neutral-900">
              {group.name}
            </p>
            <p>{t("sessionsIntro")}</p>
          </div>
        }
        back={{
          href: "/teaching",
          label: t("backToTeaching"),
        }}
        actions={
          <Button
            variant="secondary"
            onClick={refresh}
          >
            <RefreshCw
              aria-hidden
              className="size-4"
            />
            {t("refresh")}
          </Button>
        }
      />

      <Card
        title={t("sessionCount", {
          count: sessions.total,
        })}
      >
        {sessions.items.length === 0 ? (
          <EmptyState>
            {t("noSessions")}
          </EmptyState>
        ) : (
          <ul className="grid gap-3">
            {sessions.items.map((session) => {
              const formatted = formatSession(
                session,
                locale
              );

              return (
                <li
                  key={session.id}
                  className="rounded-xl border border-neutral-200 p-4"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="shrink-0 rounded-lg bg-neutral-100 p-3">
                        <CalendarCheck
                          aria-hidden
                          className="size-5 text-neutral-700"
                        />
                      </div>

                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold">
                          {formatted.date}
                        </p>

                        <p className="text-sm text-neutral-600">
                          {formatted.time}
                        </p>

                        <span className="inline-flex rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">
                          {t("completed")}
                        </span>
                      </div>
                    </div>

                    <LinkButton
                      variant="primary"
                      className="w-full shrink-0 sm:w-auto"
                      href={`/teaching/groups/${groupId}/attendance/${session.id}`}
                    >
                      {t("recordAttendance")}
                    </LinkButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {totalPages > 1 || page > 1 ? (
          <nav
            aria-label={t("sessionsTitle")}
            className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-4"
          >
            <Button
              variant="secondary"
              disabled={page <= 1}
              onClick={() =>
                setPage((previous) =>
                  Math.max(1, previous - 1)
                )
              }
            >
              <ChevronLeft
                aria-hidden
                className="size-4"
              />
              {t("previous")}
            </Button>

            <span className="text-sm text-neutral-600">
              {t("pageInfo", {
                page,
                totalPages,
              })}
            </span>

            <Button
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() =>
                setPage((previous) => previous + 1)
              }
            >
              {t("next")}
              <ChevronRight
                aria-hidden
                className="size-4"
              />
            </Button>
          </nav>
        ) : null}
      </Card>
    </>
  );
}
