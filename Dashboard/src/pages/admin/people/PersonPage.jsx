import { Link, useParams, useSearchParams } from "react-router";
import { useFormatter, useTranslations } from "use-intl";

import { peopleApi } from "@/api/endpoints";
import { ActionButton } from "@/components/form/ActionButton";
import { FormMessage } from "@/components/form/Form";
import { Badge, USER_STATUS_TONE } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DetailsList } from "@/components/ui/DetailsList";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fullName } from "@/lib/names";
import { dateOnlyToDate } from "@/lib/time";

import { ChangeRoleForm, EditPersonForm } from "./PersonForms";

export function PersonPage() {
  const t = useTranslations("Admin.people");
  const tRole = useTranslations("Roles");
  const tStatus = useTranslations("UserStatus");
  const format = useFormatter();
  usePageTitle(t("details"));
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { data: person, error, reload } = useApi(() => peopleApi.get(id), [id]);

  if (!person) return <PageStatus error={error} onRetry={reload} />;

  const isSelf = person.id === user.id;
  const date = (value) => value && format.dateTime(new Date(value), "date");

  /** Runs a status change, then reloads the page data and returns the success message. */
  const statusAction = (call, messageKey) => async () => {
    await call(person.id);
    reload();
    return t(messageKey, { email: person.email });
  };

  const groupLink = (group) => (
    <Link to={`/admin/groups/${group.id}`} className="text-brand-700 underline">
      {group.name}
    </Link>
  );

  return (
    <>
      <PageHeader
        title={fullName(person)}
        description={
          <span className="flex flex-wrap gap-2">
            <Badge>{tRole(person.role)}</Badge>
            <Badge tone={USER_STATUS_TONE[person.status]}>
              {tStatus(person.status)}
            </Badge>
          </span>
        }
        back={{ href: "/admin/people", label: t("title") }}
      />
      {searchParams.has("created") && (
        <div className="mb-6">
          <FormMessage tone="success">{t("createdNotice")}</FormMessage>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t("details")}>
          <DetailsList
            items={[
              { label: t("email"), value: person.email },
              { label: t("phone"), value: person.phone },
              {
                label: t("dateOfBirth"),
                value:
                  person.dateOfBirth &&
                  format.dateTime(dateOnlyToDate(person.dateOfBirth), "date"),
              },
              { label: t("emergencyContact"), value: person.emergencyContact },
              { label: t("joined"), value: date(person.createdAt) },
              { label: t("approvedAt"), value: date(person.approvedAt) },
              {
                label: t("consent"),
                value: person.gdprConsentAt
                  ? format.dateTime(new Date(person.gdprConsentAt), "dateTime")
                  : t("noConsent"),
              },
              {
                label: t("interests"),
                value: person.interests.map((i) => i.name).join(", "),
              },
            ]}
          />
        </Card>

        <Card title={t("groups")}>
          {person.teachingGroups.length === 0 &&
          person.enrollments.length === 0 ? (
            <p className="text-neutral-600">{t("noGroups")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {person.teachingGroups.map((group) => (
                <li key={`t-${group.id}`}>
                  {t("teaches")}: {groupLink(group)}
                </li>
              ))}
              {person.enrollments.map((group) => (
                <li key={`e-${group.id}`}>
                  {t("trainsIn")}: {groupLink(group)}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {person.status !== "REMOVED" && (
          <Card title={t("editDetails")}>
            <EditPersonForm person={person} onSaved={reload} />
          </Card>
        )}

        <div className="flex flex-col gap-6">
          {!isSelf && person.status !== "REMOVED" && (
            <Card title={t("roleTitle")}>
              <ChangeRoleForm person={person} onSaved={reload} />
            </Card>
          )}

          {!isSelf && (
            <Card
              title={t("statusTitle")}
              description={t("currentStatus", {
                status: tStatus(person.status),
              })}
            >
              <div className="flex flex-wrap gap-2">
                {person.status === "PENDING" && (
                  <ActionButton
                    action={statusAction(peopleApi.approve, "approved")}
                  >
                    {t("approve")}
                  </ActionButton>
                )}
                {person.status === "ACTIVE" && (
                  <>
                    <ActionButton
                      action={statusAction(
                        peopleApi.sendPasswordLink,
                        "linkSent",
                      )}
                      variant="secondary"
                    >
                      {t("sendLink")}
                    </ActionButton>
                    <ActionButton
                      action={statusAction(peopleApi.pause, "paused")}
                      variant="secondary"
                    >
                      {t("pause")}
                    </ActionButton>
                  </>
                )}
                {(person.status === "PAUSED" ||
                  person.status === "REMOVED") && (
                  <ActionButton
                    action={statusAction(peopleApi.reactivate, "reactivated")}
                    variant="secondary"
                  >
                    {t("reactivate")}
                  </ActionButton>
                )}
                {person.status !== "REMOVED" && (
                  <ActionButton
                    action={statusAction(peopleApi.remove, "removed")}
                    variant="danger"
                    confirmMessage={t("removeConfirm")}
                  >
                    {t("remove")}
                  </ActionButton>
                )}
              </div>
              {person.status === "REMOVED" && (
                <div className="mt-4 border-t border-neutral-200 pt-4">
                  <p className="mb-3 text-sm text-neutral-700">
                    {t("anonymizeHint")}
                  </p>
                  <ActionButton
                    action={statusAction(peopleApi.anonymize, "anonymized")}
                    variant="danger"
                    confirmMessage={t("anonymizeConfirm")}
                  >
                    {t("anonymize")}
                  </ActionButton>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
