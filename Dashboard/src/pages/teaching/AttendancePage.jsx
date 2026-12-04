import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { useParams, useNavigate } from "react-router";
import { useLocale, useTranslations } from "use-intl";

import {
  ArrowLeft,
  RefreshCw,
  Save,
  Check,
  X,
  Minus,
} from "lucide-react";

import { teachingApi } from "@/api/endpoints";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { usePageTitle } from "@/hooks/usePageTitle";

const STATUSES = [
  "PRESENT",
  "ABSENT",
  "UNMARKED",
];

const STATUS_KEYS = {
  PRESENT: "present",
  ABSENT: "absent",
  UNMARKED: "unmarked",
};

const STATUS_ICONS = {
  PRESENT: Check,
  ABSENT: X,
  UNMARKED: Minus,
};

const STATUS_STYLES = {
  PRESENT: {
    selected: "border-green-600 bg-green-100 text-green-800",
    total: "text-green-700",
  },
  ABSENT: {
    selected: "border-red-600 bg-red-100 text-red-800",
    total: "text-red-700",
  },
  UNMARKED: {
    selected: "border-neutral-600 bg-neutral-200 text-neutral-800",
    total: "text-neutral-700",
  },
};

function createDraft(participants) {
  return Object.fromEntries(
    participants.map((participant) => [
      participant.enrollmentId,
      participant.status,
    ])
  );
}

function formatDateTime(value, locale) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Europe/Helsinki",
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

export function AttendancePage() {
  const { groupId, sessionId } = useParams();

  return (
    <AttendanceContent
      key={`${groupId}:${sessionId}`}
      groupId={groupId}
      sessionId={sessionId}
    />
  );
}

function AttendanceContent({ groupId, sessionId }) {
  const t = useTranslations("Attendance");
  const locale = useLocale();
  const navigate = useNavigate();

  usePageTitle(t("sheetTitle"));

  const [sheet, setSheet] = useState(null);
  const [draft, setDraft] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [notice, setNotice] = useState(null);

  const mounted = useRef(false);
  const mutationLock = useRef(false);
  const loadVersion = useRef(0);

  const entries = (sheet?.participants ?? [])
    .filter(
      (participant) =>
        draft[participant.enrollmentId] !==
        participant.status
    )
    .map((participant) => ({
      enrollmentId: participant.enrollmentId,
      status: draft[participant.enrollmentId],
    }));

  const dirty = entries.length > 0;
  const busy = loading || saving;

  const totals = {
    PRESENT: 0,
    ABSENT: 0,
    UNMARKED: 0,
  };

  for (const participant of sheet?.participants ?? []) {
    const status =
      draft[participant.enrollmentId] ??
      participant.status;

    totals[status] += 1;
  }

  const load = useCallback(async () => {
    const version = ++loadVersion.current;

    setLoading(true);
    setLoadError(null);
    setSaveError(null);
    setNotice(null);

    try {
      const result =
        await teachingApi.getAttendance(sessionId);

      if (
        !mounted.current ||
        version !== loadVersion.current
      ) {
        return;
      }

      if (
        result.session.id !== sessionId ||
        result.session.classGroupId !== groupId ||
        !Array.isArray(result.participants) ||
        result.participants.some(
          (participant) =>
            !STATUSES.includes(participant.status)
        )
      ) {
        throw new Error("Invalid attendance response");
      }

      setSheet(result);
      setDraft(createDraft(result.participants));

    } catch (error) {
      if (
        mounted.current &&
        version === loadVersion.current
      ) {
        setSheet(null);
        setDraft({});
        setLoadError(error);
      }

    } finally {
      if (
        mounted.current &&
        version === loadVersion.current
      ) {
        setLoading(false);
      }
    }
  }, [groupId, sessionId]);

  useEffect(() => {
    mounted.current = true;
    load();

    return () => {
      mounted.current = false;
      loadVersion.current += 1;
    };
  }, [load]);

  useEffect(() => {
    if (!dirty && !saving) return;

    function beforeUnload(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener(
      "beforeunload",
      beforeUnload
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        beforeUnload
      );
    };
  }, [dirty, saving]);

  function confirmDiscard() {
    return (
      !dirty ||
      window.confirm(t("discardConfirm"))
    );
  }

  function goBack() {
    if (busy || mutationLock.current) return;
    if (!confirmDiscard()) return;

    navigate(
      `/teaching/groups/${groupId}/attendance`
    );
  }

  function refresh() {
    if (busy || mutationLock.current) return;
    if (!confirmDiscard()) return;

    load();
  }

  function discard() {
    if (busy || mutationLock.current) return;
    if (!sheet || !confirmDiscard()) return;

    setDraft(createDraft(sheet.participants));
    setNotice(null);
    setSaveError(null);
  }

  function changeStatus(enrollmentId, status) {
    if (busy || mutationLock.current) return;
    if (!STATUSES.includes(status)) return;

    setDraft((previous) => ({
      ...previous,
      [enrollmentId]: status,
    }));

    setNotice(null);
    setSaveError(null);
  }

  async function saveAttendance() {
    if (
      busy ||
      mutationLock.current ||
      entries.length === 0 ||
      entries.length > 500
    ) {
      return;
    }

    mutationLock.current = true;
    setSaving(true);
    setSaveError(null);
    setNotice(null);

    try {
      const result =
        await teachingApi.saveAttendance(
          sessionId,
          entries
        );

      if (
        result.success !== true ||
        result.sessionId !== sessionId ||
        result.changed + result.unchanged !==
          entries.length
      ) {
        throw new Error("Invalid save response");
      }

      if (!mounted.current) return;

      // Update the baseline only after the server
      // confirms that the submission succeeded.
      const savedStatuses = Object.fromEntries(
        entries.map((entry) => [
          entry.enrollmentId,
          entry.status,
        ])
      );

      setSheet((previous) => ({
        ...previous,
        participants: previous.participants.map(
          (participant) => ({
            ...participant,
            status:
              savedStatuses[
                participant.enrollmentId
              ] ?? participant.status,
          })
        ),
      }));

      setNotice("saved");

    } catch (error) {
      if (mounted.current) {
        setSaveError(error);
      }

    } finally {
      mutationLock.current = false;

      if (mounted.current) {
        setSaving(false);
      }
    }
  }

  if (loading || loadError || !sheet) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("sheetTitle")} />

        <Button
          variant="secondary"
          className="w-fit"
          onClick={() =>
            navigate(
              `/teaching/groups/${groupId}/attendance`
            )
          }
        >
          <ArrowLeft className="size-4" aria-hidden />
          {t("backToSessions")}
        </Button>

        <PageStatus
          error={loadError}
          onRetry={load}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title={t("sheetTitle")}
        description={t("sheetIntro")}
        actions={
          <Button
            variant="secondary"
            disabled={busy}
            onClick={refresh}
          >
            <RefreshCw className="size-4" aria-hidden />
            {t("refresh")}
          </Button>
        }
      />

      <Button
        variant="secondary"
        className="w-fit"
        disabled={busy}
        onClick={goBack}
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t("backToSessions")}
      </Button>

      <Card>
        <div className="space-y-2">
          <span className="inline-flex rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
            {t("completed")}
          </span>

          <p className="font-semibold">
            {formatDateTime(
              sheet.session.startsAt,
              locale
            )}
          </p>

          <p className="text-sm text-neutral-600">
            {formatDateTime(
              sheet.session.endsAt,
              locale
            )}
          </p>
        </div>
      </Card>

      <div
        className="grid grid-cols-3 gap-2 sm:gap-4"
        aria-live="polite"
      >
        {STATUSES.map((status) => (
          <Card key={status}>
            <p className="break-words text-xs font-medium text-neutral-600 sm:text-sm">
              {t(STATUS_KEYS[status])}
            </p>

            <p
              className={`mt-2 text-2xl font-bold sm:text-3xl ${STATUS_STYLES[status].total}`}
            >
              {totals[status]}
            </p>
          </Card>
        ))}
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">
            {t("total")}: {sheet.participants.length}
          </h2>

          {dirty && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
              {t("changedCount", {
                count: entries.length,
              })}
            </span>
          )}
        </div>

        {sheet.participants.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-600">
            {t("noParticipants")}
          </p>
        ) : (
          <ul className="divide-y divide-neutral-200">
            {sheet.participants.map((participant) => {
              const selected =
                draft[participant.enrollmentId];

              const name =
                `${participant.firstName} ${participant.lastName}`;

              return (
                <li
                  key={participant.enrollmentId}
                  className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <p className="min-w-0 break-words font-medium">
                    {name}
                  </p>

                  <div
                    role="group"
                    aria-label={name}
                    className="grid grid-cols-3 gap-1.5 sm:gap-2"
                  >
                    {STATUSES.map((status) => {
                      const Icon =
                        STATUS_ICONS[status];

                      const active =
                        selected === status;

                      return (
                        <button
                          key={status}
                          type="button"
                          disabled={busy}
                          aria-pressed={active}
                          onClick={() =>
                            changeStatus(
                              participant.enrollmentId,
                              status
                            )
                          }
                          className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition sm:flex-row sm:px-3 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 ${
                            active
                              ? STATUS_STYLES[status].selected
                              : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50"
                          }`}
                        >
                          <Icon
                            className="size-4 shrink-0"
                            aria-hidden
                          />

                          {t(STATUS_KEYS[status])}
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card>
        {notice && (
          <p
            role="status"
            className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800"
          >
            {t(notice)}
          </p>
        )}

        {saveError && (
          <div className="mb-4" role="alert">
            <PageStatus error={saveError} />
          </div>
        )}

        {entries.length > 500 && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800"
          >
            {t("errors.batchTooLarge")}
          </p>
        )}

        {dirty && (
          <p className="mb-4 text-sm text-amber-800">
            {t("unsavedChanges")}
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            disabled={busy || !dirty}
            onClick={discard}
          >
            {t("discard")}
          </Button>

          <Button
            variant="primary"
            disabled={
              busy ||
              !dirty ||
              entries.length > 500
            }
            onClick={saveAttendance}
          >
            <Save className="size-4" aria-hidden />

            {saving ? t("saving") : t("save")}
          </Button>
        </div>
      </Card>
    </div>
  );
}
