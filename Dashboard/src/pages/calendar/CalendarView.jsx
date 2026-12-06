import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";

import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import listPlugin from "@fullcalendar/react/list";
import fiLocale from "@fullcalendar/react/locales/fi";
import classicTheme from "@fullcalendar/react/themes/classic";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import { CalendarRange, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router";
import { useLocale, useTranslations } from "use-intl";

import { calendarApi } from "@/api/endpoints";
import { SelectField } from "@/components/form/fields";
import { FormMessage } from "@/components/form/Form";
import { Button } from "@/components/ui/Button";
import { cx } from "@/lib/cx";
import { CLUB_TIME_ZONE } from "@/lib/time";

import { EventDetailsDialog } from "./EventDetailsDialog";
import { WeekdayBulkDialog } from "./WeekdayBulkDialog";

const VIEWS = [
  { type: "dayGridMonth", label: "month" },
  { type: "timeGridWeek", label: "week" },
  { type: "listWeek", label: "list" },
];

// FullCalendar has English built in; other UI languages need their locale registered.
const CALENDAR_LOCALES = [fiLocale];

const MOBILE_QUERY = "(max-width: 767px)";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validNotificationDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return undefined;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  )
    ? value
    : undefined;
}

function subscribeToScreenSize(onChange) {
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useIsMobile() {
  return useSyncExternalStore(
    subscribeToScreenSize,
    () => window.matchMedia(MOBILE_QUERY).matches,
  );
}

/**
 * filterOptions: { disciplines, levels, instructors } as [{ value, label }] and the
 * class `groups` (admins), or null for everyone else.
 */
export function CalendarView(props) {
  const isMobile = useIsMobile();
  // Phones start in the list view: a month grid is too cramped at 360px.
  return (
    <Calendar {...props} initialView={isMobile ? "listWeek" : "dayGridMonth"} />
  );
}

function Calendar({ isAdmin, filterOptions, initialView }) {
  const t = useTranslations("Calendar");
  const tDay = useTranslations("Weekdays");
  const locale = useLocale();
  const calendarRef = useRef(null);
  const location = useLocation();

  const notificationParams = new URLSearchParams(location.search);

  const notificationDate = validNotificationDate(
    notificationParams.get("date"),
  );

  const requestedSessionId = notificationParams.get("sessionId");

  const notificationSessionId =
    UUID_PATTERN.test(requestedSessionId ?? "")
      ? requestedSessionId
      : null;

  useEffect(() => {
    if (!notificationDate) return;

    calendarRef.current?.getApi().gotoDate(notificationDate);
  }, [location.key, notificationDate]);
  // The "add or remove by weekday" dialog: null when closed. A new key resets its forms.
  const [bulk, setBulk] = useState(null);
  const openBulk = (weekday) =>
    setBulk({ key: Date.now(), weekday: weekday ?? null });
  const canBulkEdit = isAdmin && Boolean(filterOptions?.groups);
  // The current view and its title ("November 2026"), updated by FullCalendar's datesSet.
  const [visible, setVisible] = useState({ type: initialView, title: "" });
  const calendar = () => calendarRef.current?.getApi();
  const [filters, setFilters] = useState({
    disciplineId: "",
    levelId: "",
    instructorId: "",
  });
  const [loadFailed, setLoadFailed] = useState(false);
  const [selected, setSelected] = useState(null);

  // FullCalendar calls this whenever it needs the events of the visible dates. A new
  // function (after a filter change) makes it fetch again.
  const fetchEvents = useCallback(
    async (info) => {
      try {
        const events = await calendarApi.listEvents({
          start: info.start.toISOString(),
          end: info.end.toISOString(),
          ...filters,
        });
        setLoadFailed(false);
        return events;
      } catch (error) {
        setLoadFailed(true);
        throw error;
      }
    },
    [filters],
  );

  function handleEventClick(info) {
    info.jsEvent.preventDefault();
    const { event } = info;
    setSelected({
      id: event.id,
      title: event.title,
      start: event.start?.toISOString() ?? "",
      end: event.end?.toISOString() ?? "",
      extendedProps: event.extendedProps,
    });
  }

  function handleDatesSet(info) {
    setVisible({ type: info.view.type, title: info.view.title });
  }

  // For admins, each weekday name above the month and week grids is a button that opens
  // the dialog with that weekday ticked. FullCalendar's dow is 0 = Sunday … 6 = Saturday.
  function renderDayHeader(info) {
    if (info.inPopover) return info.text;
    const weekday = String(info.dow === 0 ? 7 : info.dow);
    return (
      <button
        type="button"
        className="ehms-day-header-button"
        onClick={() => openBulk(weekday)}
      >
        {info.text}
        <span className="sr-only">
          {": "}
          {t("bulk.headerButton", { weekday: tDay(weekday) })}
        </span>
      </button>
    );
  }

  const currentView = visible.type;

  return (
    <div className="flex flex-col gap-4">
      {isAdmin && filterOptions && (
        <fieldset className="grid gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-3">
          <legend className="sr-only">{t("filters")}</legend>
          <SelectField
            name="disciplineId"
            label={t("discipline")}
            placeholder={t("allDisciplines")}
            options={filterOptions.disciplines}
            value={filters.disciplineId}
            onChange={(e) =>
              setFilters({ ...filters, disciplineId: e.target.value })
            }
          />
          <SelectField
            name="levelId"
            label={t("level")}
            placeholder={t("allLevels")}
            options={filterOptions.levels}
            value={filters.levelId}
            onChange={(e) =>
              setFilters({ ...filters, levelId: e.target.value })
            }
          />
          <SelectField
            name="instructorId"
            label={t("instructor")}
            placeholder={t("allInstructors")}
            options={filterOptions.instructors}
            value={filters.instructorId}
            onChange={(e) =>
              setFilters({ ...filters, instructorId: e.target.value })
            }
          />
        </fieldset>
      )}

      {canBulkEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4">
          <p className="max-w-prose text-sm text-neutral-600">
            {t("bulk.tip")}
          </p>
          <Button variant="secondary" onClick={() => openBulk(null)}>
            <CalendarRange aria-hidden className="size-5" />
            {t("bulk.open")}
          </Button>
        </div>
      )}

      {/* Our own toolbar instead of FullCalendar's, so every button is a 44px touch target. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* On phones the title gets its own row above the buttons. */}
        <h2
          className="w-full text-lg font-semibold sm:order-2 sm:w-auto sm:flex-1"
          aria-live="polite"
        >
          {visible.title}
        </h2>
        <div className="flex items-center gap-1 sm:order-1">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => calendar()?.prev()}
            aria-label={t("previous")}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => calendar()?.today()}
          >
            {t("today")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => calendar()?.next()}
            aria-label={t("next")}
          >
            <ChevronRight aria-hidden className="size-5" />
          </Button>
        </div>
        <div
          role="group"
          aria-label={t("views")}
          className="flex rounded-lg border border-neutral-300 bg-white p-0.5 sm:order-3"
        >
          {VIEWS.map((view) => (
            <button
              key={view.type}
              type="button"
              aria-pressed={currentView === view.type}
              onClick={() => calendar()?.changeView(view.type)}
              className={cx(
                "min-h-10 rounded-md px-3 text-sm font-medium",
                currentView === view.type
                  ? "bg-brand-500 text-ink"
                  : "text-neutral-700 hover:bg-neutral-100",
              )}
            >
              {t(view.label)}
            </button>
          ))}
        </div>
      </div>

      {loadFailed && <FormMessage tone="error">{t("loadError")}</FormMessage>}

      <div className="ehms-calendar rounded-xl border border-neutral-200 bg-white p-2 sm:p-4">
        <FullCalendar
          plugins={[classicTheme, dayGridPlugin, timeGridPlugin, listPlugin]}
          ref={calendarRef}
          initialView={initialView}
          initialDate={notificationDate}
          datesSet={handleDatesSet}
          headerToolbar={false}
          locales={CALENDAR_LOCALES}
          locale={locale}
          timeZone={CLUB_TIME_ZONE}
          firstDay={1}
          height="auto"
          events={fetchEvents}
          eventClick={handleEventClick}
          {...(canBulkEdit ? { dayHeaderContent: renderDayHeader } : {})}
          eventClass={(info) =>
            cx(
              info.event.extendedProps.status === "CANCELLED"
                && "is-cancelled",
              notificationSessionId === info.event.id
                && "ring-2 ring-brand-500 ring-inset",
            )
          }
          eventTimeFormat={{
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }}
          slotHeaderFormat={{
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }}
          slotMinTime="08:00"
          slotMaxTime="23:00"
          allDaySlot={false}
          dayMaxEvents
          nowIndicator
          noEventsContent={t("noEvents")}
          eventContent={(info) => {
            const props = info.event.extendedProps;
            const cancelled = props.status === "CANCELLED";
            return (
              <span className="ehms-event">
                {info.timeText && <b>{info.timeText} </b>}
                <span className={cancelled ? "line-through" : undefined}>
                  {info.event.title}
                </span>
                {cancelled && (
                  <span className="ehms-event-tag">{t("cancelled")}</span>
                )}
                {props.instructor && (
                  <span className="ehms-event-meta"> · {props.instructor}</span>
                )}
              </span>
            );
          }}
        />
      </div>

      <EventDetailsDialog
        event={selected}
        isAdmin={isAdmin}
        onClose={() => setSelected(null)}
      />

      {canBulkEdit && (
        <WeekdayBulkDialog
          request={bulk}
          groups={filterOptions.groups}
          onClose={() => setBulk(null)}
          onChanged={() => calendar()?.refetchEvents()}
        />
      )}
    </div>
  );
}
