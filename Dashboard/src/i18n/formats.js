/**
 * Named date/time formats, used as format.dateTime(date, "time") with useFormatter().
 * Times use the 24-hour clock, as is usual in Finland.
 */
export const formats = {
  dateTime: {
    date: { day: "numeric", month: "short", year: "numeric" },
    weekdayDate: { weekday: "short", day: "numeric", month: "short" },
    time: { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
    dateTime: {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    },
  },
};
