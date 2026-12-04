
import { useEffect, useRef, useState } from "react";
import { useFormatter, useTranslations } from "use-intl";

import { profileApi } from "@/api/endpoints";
import {
  CheckboxField,
  TextAreaField,
  TextField,
} from "@/components/form/fields";
import { Form, SubmitButton } from "@/components/form/Form";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DetailsList } from "@/components/ui/DetailsList";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fullName } from "@/lib/names";
import { dateOnlyToDate } from "@/lib/time";
import {
  changePasswordSchema,
  contactInfoSchema,
} from "@/schemas/profile";

export function ProfilePage() {
  const t = useTranslations("Profile");
  const tRole = useTranslations("Roles");
  const format = useFormatter();

  usePageTitle(t("title"));

  const {
    data: profile,
    error,
    reload,
  } = useApi(profileApi.get, []);

  if (!profile) {
    return <PageStatus error={error} onRetry={reload} />;
  }

  const groups = [
    ...profile.teachingGroups.map((g) => ({
      ...g,
      relation: t("teaches"),
    })),
    ...profile.enrollments.map((g) => ({
      ...g,
      relation: t("trainsIn"),
    })),
  ];

  return (
    <>
      <PageHeader title={t("title")} />

      <div className="grid gap-6 lg:grid-cols-2">

        {/* PROFILE DETAILS */}
        <Card
          title={t("details")}
          description={t("otherDetailsNote")}
        >
          <DetailsList
            items={[
              {
                label: t("name"),
                value: fullName(profile),
              },
              {
                label: t("email"),
                value: profile.email,
              },
              {
                label: t("role"),
                value: tRole(profile.role),
              },
              {
                label: t("dateOfBirth"),
                value:
                  profile.dateOfBirth &&
                  format.dateTime(
                    dateOnlyToDate(profile.dateOfBirth),
                    "date"
                  ),
              },
              {
                label: t("memberSince"),
                value: format.dateTime(
                  new Date(profile.createdAt),
                  "date"
                ),
              },
            ]}
          />
        </Card>

        {/* CLASS GROUPS */}
        <Card title={t("groups")}>
          {groups.length === 0 ? (
            <p className="text-neutral-600">
              {t("noGroups")}
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {groups.map((group) => (
                <li
                  key={`${group.relation}-${group.id}`}
                >
                  <p className="font-medium">
                    {group.name}
                  </p>

                  <p className="text-sm text-neutral-600">
                    {group.relation} ·{" "}
                    {group.discipline?.name},{" "}
                    {group.level?.name}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* INSTRUCTOR PROFILE */}
        {profile.role === "INSTRUCTOR" && (
          <InstructorProfileCard
            key={`${profile.id}-${profile.bioEn}-${profile.bioFi}-${profile.publicProfileConsent}-${profile.avatarUpdatedAt}`}
            profile={profile}
            onSaved={reload}
          />
        )}

        {/* CONTACT INFORMATION */}
        <Card
          title={t("contact")}
          description={t("contactIntro")}
        >
          <ContactInfoForm
            profile={profile}
            onSaved={reload}
          />
        </Card>

        {/* PASSWORD */}
        <Card
          title={t("password")}
          description={t("passwordIntro")}
        >
          <PasswordForm />
        </Card>

      </div>
    </>
  );
}


/* =========================================
   INSTRUCTOR PROFILE
========================================= */

function InstructorProfileCard({ profile, onSaved }) {
  const t = useTranslations("Profile");

  const [consent, setConsent] = useState(
    profile.publicProfileConsent === true
  );

  const [avatarUrl, setAvatarUrl] = useState(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [avatarVersion, setAvatarVersion] = useState(0);

  const fileInputRef = useRef(null);

  /* LOAD PROFILE PHOTOGRAPH */

  useEffect(() => {
    let active = true;
    let objectUrl = null;

    setAvatarUrl(null);
    setAvatarError("");

    profileApi
      .getAvatar()
      .then((blob) => {
        if (!active) return;

        objectUrl = URL.createObjectURL(blob);
        setAvatarUrl(objectUrl);
      })
      .catch((error) => {
        if (active && error.status !== 404) {
          setAvatarError(t("avatarLoadError"));
        }
      });

    return () => {
      active = false;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [
    profile.avatarUpdatedAt,
    avatarVersion,
    t,
  ]);

  /* UPLOAD OR REPLACE PHOTOGRAPH */

  async function handleAvatarChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ];

    setAvatarError("");

    if (!allowedTypes.includes(file.type)) {
      setAvatarError(t("avatarInvalidType"));
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarError(t("avatarTooLarge"));
      event.target.value = "";
      return;
    }

    setAvatarBusy(true);

    try {
      await profileApi.uploadAvatar(file);

      setAvatarVersion((value) => value + 1);

      onSaved();
    } catch {
      setAvatarError(t("avatarUploadError"));
    } finally {
      setAvatarBusy(false);
      event.target.value = "";
    }
  }

  /* DELETE PHOTOGRAPH */

  async function handleAvatarDelete() {
    setAvatarBusy(true);
    setAvatarError("");

    try {
      await profileApi.deleteAvatar();

      setAvatarVersion((value) => value + 1);

      onSaved();
    } catch {
      setAvatarError(t("avatarDeleteError"));
    } finally {
      setAvatarBusy(false);
    }
  }

  /* SAVE INSTRUCTOR BIOGRAPHY AND CONSENT */

  async function handleSave(values) {
    await profileApi.updateInstructorProfile({
      bioEn: values.bioEn ?? "",
      bioFi: values.bioFi ?? "",
      publicProfileConsent: consent,
    });

    onSaved();

    return t("instructorProfileSaved");
  }

  return (
    <Card
      title={t("instructorProfile")}
      description={t("instructorProfileIntro")}
    >
      <div className="flex flex-col gap-4">

        {/* PHOTOGRAPH PREVIEW AND BUTTONS */}

        <div className="flex flex-wrap items-center gap-4">

          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={t("avatarAlt")}
              className="h-24 w-24 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-neutral-100 text-xl font-semibold text-neutral-500">
              {fullName(profile)
                .split(" ")
                .map((part) => part[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </div>
          )}

          <div className="flex flex-wrap gap-2">

            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              onChange={handleAvatarChange}
              aria-label={t("avatarAlt")}
            />

            {/* UPLOAD / REPLACE BUTTON */}

            <Button
              type="button"
              disabled={avatarBusy}
              onClick={() =>
                fileInputRef.current?.click()
              }
            >
              {avatarBusy
                ? t("avatarUploading")
                : avatarUrl
                  ? t("replaceAvatar")
                  : t("uploadAvatar")}
            </Button>

            {/* REMOVE BUTTON - ONLY WHEN IMAGE EXISTS */}

            {avatarUrl && (
              <Button
                type="button"
                variant="secondary"
                disabled={avatarBusy}
                onClick={handleAvatarDelete}
              >
                {t("removeAvatar")}
              </Button>
            )}

          </div>
        </div>

        {/* IMAGE FORMAT INFORMATION */}

        <p className="text-sm text-neutral-600">
          {t("avatarFormats")}
        </p>

        {/* PHOTOGRAPH ERRORS */}

        {avatarError && (
          <p
            role="alert"
            className="text-sm font-medium text-red-700"
          >
            {avatarError}
          </p>
        )}

        {/* PUBLICATION STATUS */}

        {profile.isPublicInstructor ? (
          <p className="text-sm text-green-700">
            {t("publicationApproved")}
          </p>
        ) : consent ? (
          <p className="text-sm text-neutral-600">
            {t("publicationPending")}
          </p>
        ) : null}

        {/* BIOGRAPHY AND CONSENT FORM */}

        <Form action={handleSave}>

          <TextAreaField
            name="bioEn"
            label={t("bioEnglish")}
            hint={t("bioEnglishHint")}
            defaultValue={profile.bioEn ?? ""}
            maxLength={500}
            rows={4}
          />

          <TextAreaField
            name="bioFi"
            label={t("bioFinnish")}
            hint={t("bioFinnishHint")}
            defaultValue={profile.bioFi ?? ""}
            maxLength={500}
            rows={4}
          />

          <CheckboxField
            name="publicProfileConsent"
            label={t("publicProfileConsent")}
            hint={t("publicProfileConsentHint")}
            checked={consent}
            onChange={(event) =>
              setConsent(event.target.checked)
            }
          />

          <SubmitButton>
            {t("saveInstructorProfile")}
          </SubmitButton>

        </Form>

      </div>
    </Card>
  );
}


/* =========================================
   CONTACT INFORMATION FORM
========================================= */

function ContactInfoForm({ profile, onSaved }) {
  const t = useTranslations("Profile");

  async function handleSave(values) {
    await profileApi.updateContact(values);

    onSaved();

    return t("contactSaved");
  }

  return (
    <Form
      action={handleSave}
      schema={contactInfoSchema}
    >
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

      <SubmitButton>
        {t("saveContact")}
      </SubmitButton>
    </Form>
  );
}


/* =========================================
   CHANGE PASSWORD FORM
========================================= */

/** Changing the password logs the user out everywhere. */

function PasswordForm() {
  const t = useTranslations("Profile");
  const { logout } = useAuth();

  async function handleChange(values) {
    await profileApi.changePassword(values);

    await logout({
      skipApi: true,
      redirectTo: "/login?passwordChanged=1",
    });
  }

  return (
    <Form
      action={handleChange}
      schema={changePasswordSchema}
    >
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

      <SubmitButton>
        {t("changePassword")}
      </SubmitButton>
    </Form>
  );
}
