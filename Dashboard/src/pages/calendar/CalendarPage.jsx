import { lazy, Suspense } from "react";
import { useTranslations } from "use-intl";

import { catalogApi, groupsApi, peopleApi } from "@/api/endpoints";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fullName } from "@/lib/names";

// FullCalendar is the largest dependency, so it is downloaded only when needed.
const CalendarView = lazy(() =>
  import("./CalendarView").then((module) => ({ default: module.CalendarView })),
);

const calendarPlaceholder = (
  <div className="h-96 animate-pulse rounded-xl bg-neutral-200" />
);

const toOptions = (rows) =>
  rows.map((row) => ({ value: row.id, label: row.name }));

/**
 * Only admins can filter; everyone else already sees just their own sessions. Admins
 * also get the class groups for adding or removing sessions by weekday.
 */
async function loadFilterOptions(isAdmin) {
  if (!isAdmin) return null;
  const [disciplines, levels, instructors, groups] = await Promise.all([
    catalogApi.listDisciplines(),
    catalogApi.listLevels(),
    peopleApi.listInstructors(),
    groupsApi.list(),
  ]);
  return {
    disciplines: toOptions(disciplines),
    levels: toOptions(levels),
    instructors: instructors.map((i) => ({ value: i.id, label: fullName(i) })),
    groups,
  };
}

export function CalendarPage() {
  const t = useTranslations("Calendar");
  usePageTitle(t("title"));
  const { user } = useAuth();
  const isAdmin = user.role === "ADMIN";
  const {
    data: filterOptions,
    error,
    reload,
  } = useApi(() => loadFilterOptions(isAdmin), [isAdmin]);

  const intro = {
    ADMIN: t("introAdmin"),
    INSTRUCTOR: t("introInstructor"),
    MEMBER: t("introMember"),
  }[user.role];

  return (
    <>
      <PageHeader title={t("title")} description={intro} />
      {filterOptions === undefined ? (
        <PageStatus error={error} onRetry={reload} />
      ) : (
        <Suspense fallback={calendarPlaceholder}>
          <CalendarView isAdmin={isAdmin} filterOptions={filterOptions} />
        </Suspense>
      )}
    </>
  );
}
