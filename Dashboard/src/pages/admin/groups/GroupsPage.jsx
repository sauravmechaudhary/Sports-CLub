import { Link } from "react-router";
import { useTranslations } from "use-intl";

import { groupsApi } from "@/api/endpoints";
import { Badge } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fullName } from "@/lib/names";
import { weekdayKey } from "@/lib/time";

export function GroupsPage() {
  const t = useTranslations("Admin.groups");
  const tDay = useTranslations("WeekdaysShort");
  usePageTitle(t("title"));
  const { data: groups, error, reload } = useApi(groupsApi.list, []);

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("intro")}
        actions={
          <LinkButton href="/admin/groups/new" variant="primary">
            {t("add")}
          </LinkButton>
        }
      />
      {!groups ? (
        <PageStatus error={error} onRetry={reload} />
      ) : groups.length === 0 ? (
        <EmptyState>{t("empty")}</EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {groups.map((group) => (
            <li key={group.id}>
              <Link
                to={`/admin/groups/${group.id}`}
                className="flex h-full flex-col gap-1 rounded-xl border border-neutral-200 bg-white p-4 hover:border-brand-600"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{group.name}</span>
                  {!group.isActive && <Badge tone="red">{t("inactive")}</Badge>}
                  {group.isPublic === false && (
                    <Badge>{t("private")}</Badge>
                  )}
                </span>
                <span className="text-sm text-neutral-700">
                  {group.discipline?.name} · {group.level?.name} ·{" "}
                  {t("participantCount", { count: group.participantCount })}
                </span>
                <span className="text-sm text-neutral-600">
                  {group.instructors.length > 0
                    ? group.instructors.map(fullName).join(", ")
                    : t("noInstructors")}
                </span>
                <span className="text-sm text-neutral-600">
                  {group.schedule.length > 0
                    ? group.schedule
                        .map(
                          (r) =>
                            `${tDay(weekdayKey(r.weekday))} ${r.startTime}–${r.endTime}`,
                        )
                        .join(", ")
                    : t("noScheduleShort")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
