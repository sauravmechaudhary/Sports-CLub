import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { useFormatter, useTranslations } from "use-intl";

import { peopleApi, sessionsApi } from "@/api/endpoints";
import { ActionButton } from "@/components/form/ActionButton";
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/form/fields";
import { Form, SubmitButton } from "@/components/form/Form";
import { Badge, SESSION_STATUS_TONE } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fullName } from "@/lib/names";
import { utcToClubTime } from "@/lib/time";
import { sessionSchema } from "@/schemas/sessions";

/** Edit, cancel or restore one session, or set a substitute instructor. */
export function SessionPage() {
  const t = useTranslations("Admin.sessions");
  const tStatus = useTranslations("SessionStatus");
  const format = useFormatter();
  usePageTitle(t("editTitle"));
  const { id } = useParams();
  const { data, error, reload } = useApi(
    () => Promise.all([sessionsApi.get(id), peopleApi.listInstructors()]),
    [id],
  );

  if (!data) return <PageStatus error={error} onRetry={reload} />;
  const [session, instructors] = data;
  const start = new Date(session.startsAt);

  return (
    <>
      <PageHeader
        title={session.classGroup.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {format.dateTime(start, "weekdayDate")}{" "}
            {format.dateTime(start, "time")}–
            {format.dateTime(new Date(session.endsAt), "time")}
            <Badge tone={SESSION_STATUS_TONE[session.status]}>
              {tStatus(session.status)}
            </Badge>
            {session.isPublic === false && (
              <Badge>{t("private")}</Badge>
            )}
            {session.classGroup.isPublic === false && (
              <Badge>{t("privateGroup")}</Badge>
            )}
          </span>
        }
        back={{ href: "/admin/sessions", label: t("back") }}
      />
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card title={t("editTitle")} description={t("editIntro")}>
          <SessionForm
            session={session}
            instructors={instructors.map((i) => ({
              value: i.id,
              label: fullName(i),
            }))}
            onSaved={reload}
          />
        </Card>
        <Card title={t("statusTitle")}>
          <p className="mb-4 text-sm text-neutral-700">
            {t("location")}: {session.classGroup.location}
          </p>
          {session.status === "SCHEDULED" ? (
            <ActionButton
              action={async () => {
                await sessionsApi.cancel(session.id);
                reload();
                return t("cancelled");
              }}
              variant="danger"
              confirmMessage={t("cancelConfirm")}
            >
              {t("cancel")}
            </ActionButton>
          ) : (
            <ActionButton
              action={async () => {
                await sessionsApi.restore(session.id);
                reload();
                return t("restored");
              }}
              variant="secondary"
            >
              {t("restore")}
            </ActionButton>
          )}
        </Card>
      </div>
    </>
  );
}

function SessionForm({ session, instructors, onSaved }) {
  const t = useTranslations("Admin.sessions");
  const tCommon = useTranslations("Common");
  const start = utcToClubTime(session.startsAt);
  const regular = session.regularInstructor;

  const [hideFromPublic, setHideFromPublic] = useState(
    session.isPublic === false
  );

  useEffect(() => {
    setHideFromPublic(session.isPublic === false);
  }, [session.id, session.isPublic]);

  async function handleSave(values) {
    await sessionsApi.update(session.id, values);
    onSaved();
    return tCommon("saved");
  }

  return (
    <Form action={handleSave} schema={sessionSchema}>
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          name="date"
          type="date"
          label={t("date")}
          defaultValue={start.date}
          required
        />
        <TextField
          name="startTime"
          type="time"
          label={t("startTime")}
          defaultValue={start.time}
          required
        />
        <TextField
          name="endTime"
          type="time"
          label={t("endTime")}
          defaultValue={utcToClubTime(session.endsAt).time}
          required
        />
      </div>
      <SelectField
        name="instructorId"
        label={t("instructor")}
        hint={[
          t("instructorHint"),
          regular && t("regularInstructor", { name: fullName(regular) }),
        ]
          .filter(Boolean)
          .join(" ")}
        options={instructors}
        placeholder={t("noInstructor")}
        defaultValue={session.instructorId ?? ""}
      />
      <TextAreaField
        name="note"
        label={t("note")}
        hint={t("noteHint")}
        defaultValue={session.note ?? ""}
      />
      <CheckboxField
        name="isPublic"
        label={t("hideFromPublic")}
        hint={t("hideFromPublicHint")}
        checked={hideFromPublic}
        onChange={(event) => setHideFromPublic(event.target.checked)}
      />
      {session.classGroup.isPublic === false && (
        <p className="text-sm text-neutral-600">
          {t("privateGroupHint")}
        </p>
      )}
      <div>
        <SubmitButton>{tCommon("save")}</SubmitButton>
      </div>
    </Form>
  );
}
