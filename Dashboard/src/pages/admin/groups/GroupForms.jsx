import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";

import { groupsApi } from "@/api/endpoints";
import {
  CheckboxField,
  CheckboxGroupField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/form/fields";
import { Form, SubmitButton } from "@/components/form/Form";
import {
  addInstructorSchema,
  classGroupSchema,
  dateRangeSchema,
  memberSelectionSchema,
  recurrenceRuleSchema,
} from "@/schemas/class-groups";

const DEFAULT_LOCATION = "Suvilahdenkatu 10, Helsinki";

/**
 * Creates a class group, or edits the given one.
 * disciplines, levels: [{ value, label }]
 */
export function ClassGroupForm({ group, disciplines, levels, onSaved }) {
  const t = useTranslations("Admin.groups");
  const tCommon = useTranslations("Common");
  const navigate = useNavigate();

  const [isActive, setIsActive] = useState(
    group?.isActive ?? true
  );
  const [isPublic, setIsPublic] = useState(
    group?.isPublic ?? true
  );

  useEffect(() => {
    setIsActive(group?.isActive ?? true);
    setIsPublic(group?.isPublic ?? true);
  }, [group?.id, group?.isActive, group?.isPublic]);

  async function handleSubmit(values) {
    if (!group) {
      const { id } = await groupsApi.create(values);
      navigate(`/admin/groups/${id}`);
      return;
    }
    await groupsApi.update(group.id, values);
    onSaved();
    return tCommon("saved");
  }

  return (
    <Form action={handleSubmit} schema={classGroupSchema}>
      <TextField
        name="name"
        label={t("name")}
        defaultValue={group?.name}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          name="disciplineId"
          label={t("discipline")}
          options={disciplines}
          placeholder={tCommon("choose")}
          defaultValue={group?.discipline?.id ?? ""}
          required
        />
        <SelectField
          name="levelId"
          label={t("level")}
          options={levels}
          placeholder={tCommon("choose")}
          defaultValue={group?.level?.id ?? ""}
          required
        />
      </div>
      <TextField
        name="location"
        label={t("location")}
        defaultValue={group?.location ?? DEFAULT_LOCATION}
        required
      />
      <TextAreaField
        name="description"
        label={t("description")}
        defaultValue={group?.description ?? ""}
      />
      <CheckboxField
        name="isActive"
        label={t("isActive")}
        checked={isActive}
        onChange={(event) => setIsActive(event.target.checked)}
      />
      <CheckboxField
        name="isPublic"
        label={t("isPublic")}
        hint={t("isPublicHint")}
        checked={isPublic}
        onChange={(event) => setIsPublic(event.target.checked)}
      />
      <div>
        <SubmitButton>{group ? tCommon("save") : t("create")}</SubmitButton>
      </div>
    </Form>
  );
}

export function AddInstructorForm({ groupId, options, onSaved }) {
  const t = useTranslations("Admin.groups");
  const tCommon = useTranslations("Common");
  if (options.length === 0) {
    return (
      <p className="text-sm text-neutral-600">{t("noOtherInstructors")}</p>
    );
  }

  async function handleAdd({ instructorId }) {
    await groupsApi.addInstructor(groupId, instructorId);
    onSaved();
    return t("instructorAdded");
  }

  return (
    <Form action={handleAdd} schema={addInstructorSchema} resetOnSuccess>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <SelectField
            name="instructorId"
            label={t("instructor")}
            options={options}
            placeholder={tCommon("choose")}
            required
          />
        </div>
        <SubmitButton variant="secondary">{t("addInstructor")}</SubmitButton>
      </div>
    </Form>
  );
}

export function ScheduleForm({ groupId, instructorOptions, today, onSaved }) {
  const t = useTranslations("Admin.groups");
  const tDay = useTranslations("Weekdays");
  const weekdays = ["1", "2", "3", "4", "5", "6", "7"].map((day) => ({
    value: day,
    label: tDay(day),
  }));

  async function handleAdd(values) {
    await groupsApi.addSchedule(groupId, values);
    onSaved();
    return t("scheduleAdded");
  }

  return (
    <Form action={handleAdd} schema={recurrenceRuleSchema} resetOnSuccess>
      <CheckboxGroupField
        name="weekdays"
        legend={t("weekdays")}
        options={weekdays}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="startTime"
          type="time"
          label={t("startTime")}
          defaultValue="18:00"
          required
        />
        <TextField
          name="endTime"
          type="time"
          label={t("endTime")}
          defaultValue="19:30"
          required
        />
        <TextField
          name="validFrom"
          type="date"
          label={t("validFrom")}
          defaultValue={today}
          required
        />
        <TextField
          name="validUntil"
          type="date"
          label={t("validUntil")}
          hint={t("validUntilHint")}
        />
      </div>
      <SelectField
        name="instructorId"
        label={t("defaultInstructor")}
        options={instructorOptions}
        placeholder={t("noDefaultInstructor")}
      />
      <div>
        <SubmitButton variant="secondary">{t("addSchedule")}</SubmitButton>
      </div>
    </Form>
  );
}

export function GenerateSessionsForm({
  groupId,
  defaultFrom,
  defaultTo,
  onSaved,
}) {
  const t = useTranslations("Admin.groups");

  async function handleGenerate(values) {
    const counts = await groupsApi.generateSessions(groupId, values);
    onSaved();
    return t("generated", counts);
  }

  return (
    <Form action={handleGenerate} schema={dateRangeSchema}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="from"
          type="date"
          label={t("from")}
          defaultValue={defaultFrom}
          required
        />
        <TextField
          name="to"
          type="date"
          label={t("to")}
          defaultValue={defaultTo}
          required
        />
      </div>
      <div>
        <SubmitButton>{t("generate")}</SubmitButton>
      </div>
    </Form>
  );
}

/** Tick one or many people to add them to the group (bulk enrollment). */
export function EnrollForm({ groupId, options, onSaved }) {
  const t = useTranslations("Admin.groups");
  if (options.length === 0) {
    return <p className="text-sm text-neutral-600">{t("nobodyToAdd")}</p>;
  }

  async function handleEnroll({ memberIds }) {
    const { count } = await groupsApi.enroll(groupId, memberIds);
    onSaved();
    return t("enrolled", { count });
  }

  return (
    <Form action={handleEnroll} schema={memberSelectionSchema} resetOnSuccess>
      <CheckboxGroupField
        name="memberIds"
        legend={t("enrollTitle")}
        hint={t("enrollHint")}
        options={options}
      />
      <div>
        <SubmitButton variant="secondary">{t("enroll")}</SubmitButton>
      </div>
    </Form>
  );
}

/** Tick one or many participants to remove them from the group. */
export function UnenrollForm({ groupId, participants, onSaved }) {
  const t = useTranslations("Admin.groups");

  async function handleUnenroll({ memberIds }) {
    const { count } = await groupsApi.unenroll(groupId, memberIds);
    onSaved();
    return t("unenrolled", { count });
  }

  return (
    <Form
      action={handleUnenroll}
      schema={memberSelectionSchema}
      resetOnSuccess
      confirmMessage={t("unenrollConfirm")}
    >
      <CheckboxGroupField
        name="memberIds"
        legend={t("participantsTitle")}
        options={participants}
      />
      <div>
        <SubmitButton variant="danger">{t("unenroll")}</SubmitButton>
      </div>
    </Form>
  );
}
