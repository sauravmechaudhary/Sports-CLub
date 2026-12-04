import { Link, useSearchParams } from "react-router";
import { useFormatter, useTranslations } from "use-intl";

import { groupsApi, sessionsApi } from "@/api/endpoints";
import { FilterForm } from "@/components/form/FilterForm";
import { SelectField, TextField } from "@/components/form/fields";
import { Badge, SESSION_STATUS_TONE } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { Pagination } from "@/components/ui/Pagination";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fullName } from "@/lib/names";
import { addDays, todayInClubTime } from "@/lib/time";
import { SESSION_STATUSES, sessionFilterSchema } from "@/schemas/sessions";

/** Admin list of sessions. Without dates it shows the next four weeks. */
export function SessionsPage() {
  const t = useTranslations("Admin.sessions");
  const tCommon = useTranslations("Common");
  const tStatus = useTranslations("SessionStatus");
  usePageTitle(t("title"));
  const [searchParams] = useSearchParams();
  const filters = sessionFilterSchema.parse(Object.fromEntries(searchParams));
  const from = filters.from ?? todayInClubTime();
  const to = filters.to ?? addDays(from, 27);
  const groups = useApi(groupsApi.list, []);
  const sessions = useApi(
    () => sessionsApi.list({ ...filters, from, to }),
    [filters, from, to],
  );

  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />

      {!groups.data ? (
        <PageStatus error={groups.error} onRetry={groups.reload} />
      ) : (
        <FilterForm className="mb-4 grid gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <TextField
            name="from"
            type="date"
            label={t("from")}
            defaultValue={from}
          />
          <TextField name="to" type="date" label={t("to")} defaultValue={to} />
          <SelectField
            name="groupId"
            label={t("group")}
            placeholder={t("anyGroup")}
            options={groups.data
              .map((g) => ({ value: g.id, label: g.name }))
              .sort((a, b) => a.label.localeCompare(b.label, "fi"))}
            defaultValue={filters.groupId ?? ""}
          />
          <SelectField
            name="status"
            label={t("status")}
            placeholder={t("anyStatus")}
            options={SESSION_STATUSES.map((status) => ({
              value: status,
              label: tStatus(status),
            }))}
            defaultValue={filters.status ?? ""}
          />
          <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
            <Button type="submit" variant="primary">
              {t("show")}
            </Button>
            <LinkButton href="/admin/sessions">{tCommon("clear")}</LinkButton>
          </div>
        </FilterForm>
      )}

      {!sessions.data ? (
        <PageStatus error={sessions.error} onRetry={sessions.reload} />
      ) : (
        <SessionList result={sessions.data} filters={filters} />
      )}
    </>
  );
}

function SessionList({ result, filters }) {
  const t = useTranslations("Admin.sessions");
  const tStatus = useTranslations("SessionStatus");
  const format = useFormatter();

  return (
    <>
      {result.items.length === 0 ? (
        <EmptyState>{t("empty")}</EmptyState>
      ) : (
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-xl border border-neutral-200 bg-white">
          {result.items.map((session) => {
            const start = new Date(session.startsAt);
            return (
              <li key={session.id}>
                <Link
                  to={`/admin/sessions/${session.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-neutral-50"
                >
                  <span>
                    <span className="block font-medium">
                      {format.dateTime(start, "weekdayDate")}{" "}
                      {format.dateTime(start, "time")}–
                      {format.dateTime(new Date(session.endsAt), "time")}
                    </span>
                    <span className="block text-sm text-neutral-600">
                      {session.classGroup?.name} ·{" "}
                      {session.instructor
                        ? fullName(session.instructor)
                        : t("noInstructor")}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge tone={SESSION_STATUS_TONE[session.status]}>
                      {tStatus(session.status)}
                    </Badge>
                    {session.isPublic === false && (
                      <Badge>{t("private")}</Badge>
                    )}
                    {session.classGroup?.isPublic === false && (
                      <Badge>{t("privateGroup")}</Badge>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination
        page={result.page}
        pageCount={result.pageCount}
        basePath="/admin/sessions"
        params={{
          from: filters.from,
          to: filters.to,
          groupId: filters.groupId,
          status: filters.status,
        }}
      />
    </>
  );
}
