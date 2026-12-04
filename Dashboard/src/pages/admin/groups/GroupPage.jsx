import { Link, useNavigate, useParams } from "react-router";
import { useFormatter, useTranslations } from "use-intl";

import { catalogApi, groupsApi, peopleApi } from "@/api/endpoints";
import { ActionButton } from "@/components/form/ActionButton";
import { Badge, SESSION_STATUS_TONE } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fullName } from "@/lib/names";
import {
  addDays,
  dateOnlyToDate,
  todayInClubTime,
  weekdayKey,
} from "@/lib/time";

import {
  AddInstructorForm,
  ClassGroupForm,
  EnrollForm,
  GenerateSessionsForm,
  ScheduleForm,
  UnenrollForm,
} from "./GroupForms";

const toOptions = (rows) =>
  rows.map((row) => ({ value: row.id, label: row.name }));

async function loadGroupPage(id) {
  const [group, disciplines, levels, instructors, enrollable] =
    await Promise.all([
      groupsApi.get(id),
      catalogApi.listDisciplines(),
      catalogApi.listLevels(),
      peopleApi.listInstructors(),
      groupsApi.listEnrollable(id),
    ]);
  return { group, disciplines, levels, instructors, enrollable };
}

export function GroupPage() {
  const t = useTranslations("Admin.groups");
  const tCommon = useTranslations("Common");
  const tDay = useTranslations("Weekdays");
  const tStatus = useTranslations("SessionStatus");
  const tUserStatus = useTranslations("UserStatus");
  const format = useFormatter();
  usePageTitle(t("details"));
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error, reload } = useApi(() => loadGroupPage(id), [id]);

  if (!data) return <PageStatus error={error} onRetry={reload} />;

  const { group, disciplines, levels, instructors, enrollable } = data;
  const today = todayInClubTime();
  const assignedIds = new Set(group.instructors.map((i) => i.id));
  const groupInstructorOptions = group.instructors.map((i) => ({
    value: i.id,
    label: fullName(i),
  }));
  const day = (value) => format.dateTime(dateOnlyToDate(value), "date");

  async function handleDelete() {
    await groupsApi.remove(group.id);
    navigate("/admin/groups", { replace: true });
  }

  return (
    <>
      <PageHeader
        title={group.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {group.discipline?.name} · {group.level?.name}
            {!group.isActive && <Badge tone="red">{t("inactive")}</Badge>}
            {group.isPublic === false && (
              <Badge>{t("private")}</Badge>
            )}
          </span>
        }
        back={{ href: "/admin/groups", label: t("title") }}
        actions={
          <ActionButton
            action={handleDelete}
            variant="danger"
            confirmMessage={t("deleteConfirm")}
          >
            {t("deleteGroup")}
          </ActionButton>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t("details")}>
          <ClassGroupForm
            group={group}
            disciplines={toOptions(disciplines)}
            levels={toOptions(levels)}
            onSaved={reload}
          />
        </Card>

        <div className="flex flex-col gap-6">
          <Card title={t("instructorsTitle")}>
            {group.instructors.length === 0 ? (
              <p className="mb-4 text-neutral-600">{t("noInstructors")}</p>
            ) : (
              <ul className="mb-4 flex flex-col divide-y divide-neutral-200">
                {group.instructors.map((instructor) => (
                  <li
                    key={instructor.id}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <Link
                      to={`/admin/people/${instructor.id}`}
                      className="text-brand-700 underline"
                    >
                      {fullName(instructor)}
                    </Link>
                    <ActionButton
                      action={async () => {
                        await groupsApi.removeInstructor(
                          group.id,
                          instructor.id,
                        );
                        reload();
                      }}
                      variant="ghost"
                      size="sm"
                      confirmMessage={t("removeInstructorConfirm")}
                    >
                      {tCommon("remove")}
                    </ActionButton>
                  </li>
                ))}
              </ul>
            )}
            <AddInstructorForm
              groupId={group.id}
              options={instructors
                .filter((i) => !assignedIds.has(i.id))
                .map((i) => ({ value: i.id, label: fullName(i) }))}
              onSaved={reload}
            />
          </Card>

          <Card title={t("scheduleTitle")} description={t("scheduleIntro")}>
            {group.schedule.length === 0 ? (
              <p className="mb-4 text-neutral-600">{t("noScheduleYet")}</p>
            ) : (
              <ul className="mb-4 flex flex-col divide-y divide-neutral-200">
                {group.schedule.map((rule) => (
                  <li
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <span>
                      <span className="block font-medium">
                        {t("ruleSummary", {
                          weekday: tDay(weekdayKey(rule.weekday)),
                          start: rule.startTime,
                          end: rule.endTime,
                        })}
                      </span>
                      <span className="block text-sm text-neutral-600">
                        {rule.validUntil
                          ? t("ruleValidityUntil", {
                              from: day(rule.validFrom),
                              until: day(rule.validUntil),
                            })
                          : t("ruleValidity", { from: day(rule.validFrom) })}
                        {rule.instructor && ` · ${fullName(rule.instructor)}`}
                      </span>
                    </span>
                    <ActionButton
                      action={async () => {
                        await groupsApi.removeSchedule(group.id, rule.id);
                        reload();
                      }}
                      variant="ghost"
                      size="sm"
                      confirmMessage={t("removeScheduleConfirm")}
                    >
                      {tCommon("remove")}
                    </ActionButton>
                  </li>
                ))}
              </ul>
            )}
            <details className="rounded-lg border border-neutral-200 p-3">
              <summary className="min-h-11 cursor-pointer content-center font-medium">
                {t("addScheduleTitle")}
              </summary>
              <div className="pt-3">
                <ScheduleForm
                  groupId={group.id}
                  instructorOptions={groupInstructorOptions}
                  today={today}
                  onSaved={reload}
                />
              </div>
            </details>
          </Card>
        </div>

        <Card title={t("generateTitle")} description={t("generateIntro")}>
          <GenerateSessionsForm
            groupId={group.id}
            defaultFrom={today}
            defaultTo={addDays(today, 8 * 7)}
            onSaved={reload}
          />
        </Card>

        <Card
          title={t("upcomingTitle")}
          actions={
            <LinkButton href={`/admin/sessions?groupId=${group.id}`} size="sm">
              {t("allSessions")}
            </LinkButton>
          }
        >
          {group.upcomingSessions.length === 0 ? (
            <p className="text-neutral-600">{t("noUpcoming")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-neutral-200">
              {group.upcomingSessions.map((session) => {
                const start = new Date(session.startsAt);
                return (
                  <li key={session.id}>
                    <Link
                      to={`/admin/sessions/${session.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 hover:bg-neutral-50"
                    >
                      <span>
                        <span className="block font-medium">
                          {format.dateTime(start, "weekdayDate")}{" "}
                          {format.dateTime(start, "time")}–
                          {format.dateTime(new Date(session.endsAt), "time")}
                        </span>
                        <span className="block text-sm text-neutral-600">
                          {session.instructor
                            ? fullName(session.instructor)
                            : "–"}
                        </span>
                      </span>
                      <Badge tone={SESSION_STATUS_TONE[session.status]}>
                        {tStatus(session.status)}
                      </Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card
          title={t("participantsTitle")}
          className="lg:col-span-2"
          actions={
            <LinkButton href={`/teaching/${group.id}`} size="sm">
              {t("participantListLink")}
            </LinkButton>
          }
        >
          <div className="grid gap-6 lg:grid-cols-2">
            {group.participants.length === 0 ? (
              <p className="text-neutral-600">{t("noParticipants")}</p>
            ) : (
              <UnenrollForm
                groupId={group.id}
                participants={group.participants.map((member) => ({
                  value: member.id,
                  label:
                    member.status === "ACTIVE"
                      ? fullName(member)
                      : `${fullName(member)} (${tUserStatus(member.status)})`,
                }))}
                onSaved={reload}
              />
            )}
            <EnrollForm
              groupId={group.id}
              options={enrollable.map((p) => ({
                value: p.id,
                label:
                  p.role === "INSTRUCTOR"
                    ? t("instructorSuffix", { name: fullName(p) })
                    : fullName(p),
              }))}
              onSaved={reload}
            />
          </div>
        </Card>
      </div>
    </>
  );
}
