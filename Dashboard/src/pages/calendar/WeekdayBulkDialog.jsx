import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useFormatter, useTranslations } from "use-intl";

import { sessionsApi } from "@/api/endpoints";
import {
  CheckboxField,
  CheckboxGroupField,
  RadioGroupField,
  SelectField,
  TextField,
} from "@/components/form/fields";
import { Form, SubmitButton } from "@/components/form/Form";
import { Button } from "@/components/ui/Button";
import { cx } from "@/lib/cx";
import { fullName } from "@/lib/names";
import { addDays, todayInClubTime } from "@/lib/time";
import { bulkAddSchema, bulkRemoveSchema } from "@/schemas/sessions";

const WEEKDAYS = ["1", "2", "3", "4", "5", "6", "7"];
const TABS = ["add", "remove"];

/**
 * Admin dialog for adding or removing every session on some weekdays at once,
 * e.g. "remove all Monday sessions" or "add Wednesday sessions for the autumn".
 *
 * request: null (closed) or { key, weekday: "1"…"7" | null } – a new key resets the forms,
 *   `weekday` is ticked in advance (set when a weekday name in the calendar was clicked).
 * groups: class groups from GET /admin/groups (with their instructors).
 * onChanged(): called after sessions were added or removed, to reload the calendar.
 */
export function WeekdayBulkDialog({ request, groups, onClose, onChanged }) {
  const t = useTranslations("Calendar.bulk");
  const dialogRef = useRef(null);
  const [tab, setTab] = useState("add");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (request && !dialog?.open) dialog?.showModal();
    if (!request && dialog?.open) dialog.close();
  }, [request]);

  const defaultWeekdays = request?.weekday ? [request.weekday] : [];
  const formProps = { groups, defaultWeekdays, onChanged };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="bulk-dialog-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto rounded-xl p-0 shadow-xl backdrop:bg-black/40"
    >
      {request && (
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 id="bulk-dialog-title" className="text-xl font-semibold">
                {t("title")}
              </h2>
              <p className="mt-1 text-sm text-neutral-600">{t("intro")}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => dialogRef.current?.close()}
              aria-label={t("close")}
            >
              <X aria-hidden className="size-5" />
            </Button>
          </div>

          <div
            role="group"
            aria-label={t("action")}
            className="flex rounded-lg border border-neutral-300 bg-white p-0.5"
          >
            {TABS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={tab === value}
                onClick={() => setTab(value)}
                className={cx(
                  "min-h-10 flex-1 rounded-md px-3 text-sm font-medium",
                  tab === value
                    ? "bg-brand-500 text-ink"
                    : "text-neutral-700 hover:bg-neutral-100",
                )}
              >
                {t(value === "add" ? "addTab" : "removeTab")}
              </button>
            ))}
          </div>

          {tab === "add" ? (
            <AddForm key={request.key} {...formProps} />
          ) : (
            <RemoveForm key={request.key} {...formProps} />
          )}
        </div>
      )}
    </dialog>
  );
}

function useWeekdayOptions() {
  const tDay = useTranslations("Weekdays");
  return WEEKDAYS.map((day) => ({ value: day, label: tDay(day) }));
}

function groupOptions(groups, t) {
  return groups.map((group) => ({
    value: group.id,
    label: group.isActive ? group.name : `${group.name} (${t("inactive")})`,
  }));
}

/** Adds weekly times for one group and creates their sessions in the chosen period. */
function AddForm({ groups, defaultWeekdays, onChanged }) {
  const t = useTranslations("Calendar.bulk");
  const tCommon = useTranslations("Common");
  const weekdayOptions = useWeekdayOptions();
  const today = todayInClubTime();
  const [groupId, setGroupId] = useState("");
  // Only the chosen group's own instructors can be its default instructor (see API.md).
  const instructors = (
    groups.find((g) => g.id === groupId)?.instructors ?? []
  ).map((i) => ({ value: i.id, label: fullName(i) }));

  async function handleAdd(values) {
    const counts = await sessionsApi.bulkAdd(values);
    onChanged();
    return t("added", counts);
  }

  return (
    <Form action={handleAdd} schema={bulkAddSchema}>
      <SelectField
        name="classGroupId"
        label={t("group")}
        options={groupOptions(groups, t)}
        placeholder={tCommon("choose")}
        value={groupId}
        onChange={(event) => setGroupId(event.target.value)}
        required
      />
      <CheckboxGroupField
        name="weekdays"
        legend={t("weekdays")}
        options={weekdayOptions}
        defaultValues={defaultWeekdays}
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
          name="from"
          type="date"
          label={t("from")}
          defaultValue={today}
          required
        />
        <TextField
          name="to"
          type="date"
          label={t("to")}
          defaultValue={addDays(today, 8 * 7)}
          hint={t("addRangeHint")}
          required
        />
      </div>
      {/* A new key when the group changes, so the previous group's choice is cleared. */}
      <SelectField
        key={groupId}
        name="instructorId"
        label={t("instructor")}
        hint={groupId ? t("instructorHint") : t("chooseGroupFirst")}
        options={instructors}
        placeholder={t("noDefaultInstructor")}
        defaultValue={instructors.length === 1 ? instructors[0].value : ""}
      />
      <div>
        <SubmitButton>{t("addSubmit")}</SubmitButton>
      </div>
    </Form>
  );
}

/**
 * Deletes or cancels every matching session. It first asks the API how many sessions
 * and weekly times would change (dryRun) and lets the admin confirm that number.
 */
function RemoveForm({ groups, defaultWeekdays, onChanged }) {
  const t = useTranslations("Calendar.bulk");
  const tDay = useTranslations("Weekdays");
  const format = useFormatter();
  const weekdayOptions = useWeekdayOptions();

  async function handleRemove(values) {
    const preview = await sessionsApi.bulkRemove(values, { dryRun: true });
    if (preview.sessions === 0 && preview.rules === 0) {
      return t("nothingToRemove");
    }
    const weekdays = format.list(
      WEEKDAYS.filter((day) => values.weekdays.includes(day)).map((day) =>
        tDay(day),
      ),
    );
    // With times chosen: "Delete 8 sessions on Wednesday, 18:00–19:30?"
    const time = timeText(values, t);
    const isDelete = values.mode === "delete";
    const question = t(isDelete ? "deleteConfirm" : "cancelConfirm", {
      ...preview,
      weekdays: time ? `${weekdays}, ${time}` : weekdays,
    });
    if (!window.confirm(question)) return undefined;

    const counts = await sessionsApi.bulkRemove(values);
    onChanged();
    return t(isDelete ? "deleted" : "cancelled", counts);
  }

  return (
    <Form action={handleRemove} schema={bulkRemoveSchema}>
      <CheckboxGroupField
        name="weekdays"
        legend={t("weekdays")}
        options={weekdayOptions}
        defaultValues={defaultWeekdays}
      />
      <SelectField
        name="classGroupId"
        label={t("group")}
        options={groupOptions(groups, t)}
        placeholder={t("allGroups")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="startTime"
          type="time"
          label={t("startTime")}
          hint={t("startTimeHint")}
        />
        <TextField
          name="endTime"
          type="time"
          label={t("endTime")}
          hint={t("endTimeHint")}
        />
        <TextField
          name="from"
          type="date"
          label={t("from")}
          defaultValue={todayInClubTime()}
          required
        />
        <TextField name="to" type="date" label={t("to")} hint={t("toHint")} />
      </div>
      <RadioGroupField
        name="mode"
        legend={t("mode")}
        defaultValue="delete"
        options={[
          {
            value: "delete",
            label: t("modeDelete"),
            hint: t("modeDeleteHint"),
          },
          {
            value: "cancel",
            label: t("modeCancel"),
            hint: t("modeCancelHint"),
          },
        ]}
      />
      <CheckboxField
        name="endSchedule"
        label={t("endSchedule")}
        hint={t("endScheduleHint")}
        defaultChecked
      />
      <div>
        <SubmitButton variant="danger">{t("removeSubmit")}</SubmitButton>
      </div>
    </Form>
  );
}

/** The chosen times as text ("18:00–19:30", "from 18:00", "until 19:30"), or "". */
function timeText({ startTime, endTime }, t) {
  if (startTime && endTime) {
    return t("timeBetween", { start: startTime, end: endTime });
  }
  if (startTime) return t("timeFrom", { start: startTime });
  if (endTime) return t("timeUntil", { end: endTime });
  return "";
}
