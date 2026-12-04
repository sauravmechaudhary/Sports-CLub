import { useParams } from "react-router";
import { useTranslations } from "use-intl";

import { teachingApi } from "@/api/endpoints";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fullName } from "@/lib/names";

/**
 * Participant list of one class group, for its instructors and admins. The API answers
 * 403 to anyone else, even if they guess the URL.
 */
export function ParticipantsPage() {
  const t = useTranslations("Teaching");
  const tAttendance = useTranslations("Attendance");
  usePageTitle(t("participantsTitle"));
  const { groupId } = useParams();
  const { user } = useAuth();
  const {
    data: group,
    error,
    reload,
  } = useApi(() => teachingApi.participants(groupId), [groupId]);

  if (!group) return <PageStatus error={error} onRetry={reload} />;

  return (
    <>
      <PageHeader
        title={t("participantsTitle")}
        description={t("participantsIntro", {
          group: group.name,
          discipline: group.discipline?.name ?? "",
          level: group.level?.name ?? "",
        })}
        back={{
          href:
            user.role === "ADMIN" ? `/admin/groups/${group.id}` : "/teaching",
          label: t("back"),
        }}
      />
      {group.participants.length === 0 ? (
        <EmptyState>{t("noParticipants")}</EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {group.participants.map((member) => (
            <li
              key={member.id}
              className="rounded-xl border border-neutral-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">
                  {fullName(member)}
                </p>

                {member.trackNewMember === true &&
                  member.isNew === true && (
                    <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                      {tAttendance("newBadge")}
                    </span>
                  )}
              </div>

              {member.trackNewMember === true &&
                member.isNew === true &&
                Number.isInteger(member.attendedCount) &&
                Number.isInteger(member.remainingAttendances) && (
                  <div className="mt-3 rounded-lg bg-neutral-50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="text-neutral-600">
                        {tAttendance("remainingAttendances", {
                          count: member.remainingAttendances,
                        })}
                      </span>

                      <span className="font-semibold text-neutral-800">
                        {Math.min(5, Math.max(0, member.attendedCount))}/5
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={tAttendance("newBadge")}
                      aria-valuemin={0}
                      aria-valuemax={5}
                      aria-valuenow={Math.min(
                        5,
                        Math.max(0, member.attendedCount)
                      )}
                      className="mt-2 grid grid-cols-5 gap-1.5"
                    >
                      {[1, 2, 3, 4, 5].map((step) => (
                        <span
                          key={step}
                          aria-hidden
                          className={`h-2 rounded-full ${
                            step <= member.attendedCount
                              ? "bg-green-600"
                              : "bg-neutral-200"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              <dl className="mt-2 grid grid-cols-[max-content_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="text-neutral-600">{t("phone")}</dt>
                <dd>
                  {member.phone ? (
                    <a
                      href={`tel:${member.phone}`}
                      className="text-brand-700 underline"
                    >
                      {member.phone}
                    </a>
                  ) : (
                    "–"
                  )}
                </dd>
                <dt className="text-neutral-600">{t("email")}</dt>
                <dd className="break-all">
                  <a
                    href={`mailto:${member.email}`}
                    className="text-brand-700 underline"
                  >
                    {member.email}
                  </a>
                </dd>
                <dt className="text-neutral-600">{t("emergencyContact")}</dt>
                <dd>{member.emergencyContact ?? "–"}</dd>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
