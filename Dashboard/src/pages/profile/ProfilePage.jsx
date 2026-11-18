import { useFormatter, useTranslations } from "use-intl";

import { profileApi } from "@/api/endpoints";
import { TextField } from "@/components/form/fields";
import { Form, SubmitButton } from "@/components/form/Form";
import { Card } from "@/components/ui/Card";
import { DetailsList } from "@/components/ui/DetailsList";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fullName } from "@/lib/names";
import { dateOnlyToDate } from "@/lib/time";
import { changePasswordSchema, contactInfoSchema } from "@/schemas/profile";

export function ProfilePage() {
  const t = useTranslations("Profile");
  const tRole = useTranslations("Roles");
  const format = useFormatter();
  usePageTitle(t("title"));
  const { data: profile, error, reload } = useApi(profileApi.get, []);

  if (!profile) return <PageStatus error={error} onRetry={reload} />;

  const groups = [
    ...profile.teachingGroups.map((g) => ({ ...g, relation: t("teaches") })),
    ...profile.enrollments.map((g) => ({ ...g, relation: t("trainsIn") })),
  ];

  return (
    <>
      <PageHeader title={t("title")} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t("details")} description={t("otherDetailsNote")}>
          <DetailsList
            items={[
              { label: t("name"), value: fullName(profile) },
              { label: t("email"), value: profile.email },
              { label: t("role"), value: tRole(profile.role) },
              {
                label: t("dateOfBirth"),
                value:
                  profile.dateOfBirth &&
                  format.dateTime(dateOnlyToDate(profile.dateOfBirth), "date"),
              },
              {
                label: t("memberSince"),
                value: format.dateTime(new Date(profile.createdAt), "date"),
              },
            ]}
          />
        </Card>

        <Card title={t("groups")}>
          {groups.length === 0 ? (
            <p className="text-neutral-600">{t("noGroups")}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {groups.map((group) => (
                <li key={`${group.relation}-${group.id}`}>
                  <p className="font-medium">{group.name}</p>
                  <p className="text-sm text-neutral-600">
                    {group.relation} · {group.discipline?.name},{" "}
                    {group.level?.name}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t("contact")} description={t("contactIntro")}>
          <ContactInfoForm profile={profile} onSaved={reload} />
        </Card>

        <Card title={t("password")} description={t("passwordIntro")}>
          <PasswordForm />
        </Card>
      </div>
    </>
  );
}

function ContactInfoForm({ profile, onSaved }) {
  const t = useTranslations("Profile");

  async function handleSave(values) {
    await profileApi.updateContact(values);
    onSaved();
    return t("contactSaved");
  }

  return (
    <Form action={handleSave} schema={contactInfoSchema}>
      <TextField
        name="phone"
        type="tel"
        label={t("phone")}
        autoComplete="tel"
        defaultValue={profile.phone ?? ""}
      />
      <TextField
        name="emergencyContact"
        label={t("emergencyContact")}
        hint={t("emergencyContactHint")}
        defaultValue={profile.emergencyContact ?? ""}
      />
      <SubmitButton>{t("saveContact")}</SubmitButton>
    </Form>
  );
}

/** Changing the password logs the user out everywhere, including this browser. */
function PasswordForm() {
  const t = useTranslations("Profile");
  const { logout } = useAuth();

  async function handleChange(values) {
    await profileApi.changePassword(values);
    await logout({ skipApi: true, redirectTo: "/login?passwordChanged=1" });
  }

  return (
    <Form action={handleChange} schema={changePasswordSchema}>
      <TextField
        name="currentPassword"
        type="password"
        label={t("currentPassword")}
        autoComplete="current-password"
        required
      />
      <TextField
        name="newPassword"
        type="password"
        label={t("newPassword")}
        autoComplete="new-password"
        required
      />
      <TextField
        name="confirmPassword"
        type="password"
        label={t("confirmPassword")}
        autoComplete="new-password"
        required
      />
      <SubmitButton>{t("changePassword")}</SubmitButton>
    </Form>
  );
}
