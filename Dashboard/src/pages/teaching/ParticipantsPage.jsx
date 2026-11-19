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
              <p className="font-semibold">{fullName(member)}</p>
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
