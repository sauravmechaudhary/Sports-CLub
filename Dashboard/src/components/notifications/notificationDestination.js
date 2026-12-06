const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function getDestination(notification, role) {
  const data = notification.data ?? {};

  switch (notification.type) {
    case "ENROLLMENT_REQUESTED":
      if (role !== "INSTRUCTOR") return "/calendar";

      return UUID_PATTERN.test(data.requestId ?? "")
        ? `/teaching?requestId=${data.requestId}#enrollment-requests-heading`
        : "/teaching#enrollment-requests-heading";

    case "ENROLLMENT_APPROVED":
    case "ENROLLMENT_REJECTED":
      if (role !== "MEMBER" && role !== "INSTRUCTOR") {
        return "/calendar";
      }

      {
        const query = new URLSearchParams({
          status: notification.type === "ENROLLMENT_APPROVED"
            ? "APPROVED"
            : "REJECTED",
        });

        if (UUID_PATTERN.test(data.requestId ?? "")) {
          query.set("requestId", data.requestId);
        }

        return `/classes?${query}#enrollment-history`;
      }

    case "SESSION_CANCELLED":
    case "SESSION_RESCHEDULED": {
      const query = new URLSearchParams();

      if (isValidDate(data.calendarDate)) {
        query.set("date", data.calendarDate);
      }

      if (UUID_PATTERN.test(data.sessionId ?? "")) {
        query.set("sessionId", data.sessionId);
      }

      const search = query.toString();

      return search ? `/calendar?${search}` : "/calendar";
    }

    default:
      return "/calendar";
  }
}
