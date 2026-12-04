import { useFormatter, useTranslations } from "use-intl";
import { CalendarCheck } from "lucide-react";

import { teachingApi } from "@/api/endpoints";
import { LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { EnrollmentRequestsPanel } from "./EnrollmentRequestsPanel";

/** An instructor's class groups and the sessions they teach next. */
export function TeachingPage() {
  const t = useTranslations("Teaching");
  const tAttendance = useTranslations("Attendance");
  const tStatus = useTranslations("SessionStatus");
  const format = useFormatter();
  usePageTitle(t("title"));
  const { data, error, reload } = useApi(teachingApi.overview, []);

  if (!data) return <PageStatus error={error} onRetry={reload} />;
  const { groups, upcoming } = data;

  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      <EnrollmentRequestsPanel onChanged={reload} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t("groups")}>
          {groups.length === 0 ? (
            <p className="text-neutral-600">{t("noGroups")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-neutral-200">
              {groups.map((group) => (
                <li
                  key={group.id}
                  className="flex flex-col items-start gap-3 py-4"
                >
                  <div>
                    <p className="font-medium">{group.name}</p>
                    <p className="text-sm text-neutral-600">
                      {group.discipline?.name}, {group.level?.name} ·{" "}
                      {t("participantCount", { count: group.participantCount })}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <LinkButton href={`/teaching/${group.id}`} size="sm">
                      {t("viewParticipants")}
                    </LinkButton>

                    <LinkButton
                      href={`/teaching/groups/${group.id}/attendance`}
                      size="sm"
                      variant="primary"
                    >
                      <CalendarCheck
                        className="size-4"
                        aria-hidden
                      />
                      {tAttendance("openAttendance")}
                    </LinkButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t("upcoming")}>
          {upcoming.length === 0 ? (
            <p className="text-neutral-600">{t("noSessions")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-neutral-200">
              {upcoming.map((session) => {
                const start = new Date(session.startsAt);
                return (
                  <li key={session.id} className="py-3">
                    <p className="font-medium">
                      {format.dateTime(start, "weekdayDate")}{" "}
                      {format.dateTime(start, "time")}–
                      {format.dateTime(new Date(session.endsAt), "time")}
                    </p>
                    <p className="text-sm text-neutral-600">
                      {session.classGroup.name}
                      {session.status === "CANCELLED" &&
                        ` · ${tStatus("CANCELLED")}`}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
