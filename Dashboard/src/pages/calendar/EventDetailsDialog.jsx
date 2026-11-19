import { useEffect, useRef } from "react";
import { useFormatter, useTranslations } from "use-intl";

import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { DetailsList } from "@/components/ui/DetailsList";

/** Details of a clicked session, in an accessible modal <dialog>. */
export function EventDetailsDialog({ event, isAdmin, onClose }) {
  const t = useTranslations("Calendar");
  const tStatus = useTranslations("SessionStatus");
  const format = useFormatter();
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (event && !dialog?.open) dialog?.showModal();
    if (!event && dialog?.open) dialog.close();
  }, [event]);

  const details = event?.extendedProps;
  const start = event ? new Date(event.start) : null;
  const end = event ? new Date(event.end) : null;

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="event-dialog-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl p-0 shadow-xl backdrop:bg-black/40"
    >
      {event && details && start && end && (
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 id="event-dialog-title" className="text-xl font-semibold">
              {event.title}
            </h2>
            <Badge tone={details.status === "CANCELLED" ? "red" : "green"}>
              {tStatus(details.status)}
            </Badge>
          </div>
          <DetailsList
            items={[
              {
                label: t("date"),
                value: format.dateTime(start, "weekdayDate"),
              },
              {
                label: t("time"),
                value: `${format.dateTime(start, "time")}–${format.dateTime(end, "time")}`,
              },
              { label: t("discipline"), value: details.discipline },
              { label: t("level"), value: details.level },
              {
                label: t("instructor"),
                value: details.instructor ?? t("noInstructor"),
              },
              { label: t("location"), value: details.location },
              ...(details.note
                ? [{ label: t("note"), value: details.note }]
                : []),
            ]}
          />
          <div className="flex flex-wrap gap-2">
            {details.canViewParticipants && (
              <LinkButton href={`/teaching/${details.classGroupId}`}>
                {t("participants")}
              </LinkButton>
            )}
            {isAdmin && (
              <LinkButton href={`/admin/sessions/${event.id}`}>
                {t("editSession")}
              </LinkButton>
            )}
            <Button
              variant="primary"
              onClick={() => dialogRef.current?.close()}
              className="ml-auto"
            >
              {t("close")}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
