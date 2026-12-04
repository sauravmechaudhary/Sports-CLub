import { ApiError } from "./client";

/**
 * Error codes the API can return (see API.md) and the message shown for each.
 * Codes are kept separate from message keys so the backend doesn't need to know how
 * the frontend organises its texts.
 */
const ERROR_MESSAGES = {
  sessionCancelled: "Attendance.errors.sessionCancelled",
  sessionNotEnded: "Attendance.errors.sessionNotEnded",
  enrollmentNotFound: "Attendance.errors.enrollmentNotFound",
  enrollmentAfterSession: "Attendance.errors.enrollmentAfterSession",
  invalidAttendanceStatus: "Attendance.errors.invalidAttendanceStatus",
  duplicateAttendanceEntry: "Attendance.errors.duplicateAttendanceEntry",
  groupNotFound: "Enrollment.errors.groupNotFound",
  groupNotAvailable: "Enrollment.errors.groupNotAvailable",
  alreadyTeachingGroup: "Enrollment.errors.alreadyTeachingGroup",
  noAssignedInstructor: "Enrollment.errors.noAssignedInstructor",
  alreadyEnrolled: "Enrollment.errors.alreadyEnrolled",
  requestAlreadyPending: "Enrollment.errors.requestAlreadyPending",
  requestNotFound: "Enrollment.errors.requestNotFound",
  requestAlreadyResolved: "Enrollment.errors.requestAlreadyResolved",
  applicantNotEligible: "Enrollment.errors.applicantNotEligible",
  invalidDecision: "Enrollment.errors.invalidDecision",
  forbidden: "Enrollment.errors.forbidden",
  network: "ErrorPage.network",
  validation: "Validation.fixErrors",
  invalidCredentials: "Auth.login.invalid",
  accountPending: "Auth.login.pending",
  accountPaused: "Auth.login.paused",
  invalidLink: "Auth.reset.invalidLink",
  invalidToken: "Auth.reset.invalidLink",
  rateLimited: "Validation.rateLimited",
  personNotFound: "Admin.people.notFound",
  notYourself: "Admin.people.notYourself",
  isRemoved: "Admin.people.isRemoved",
  stillTeaching: "Admin.people.stillTeaching",
  invalidStatusChange: "Admin.people.invalidStatusChange",
  removeFirst: "Admin.people.removeFirst",
  mustBeActive: "Admin.people.mustBeActive",
  disciplineInUse: "Admin.disciplines.inUse",
  levelInUse: "Admin.levels.inUse",
  noSchedule: "Admin.groups.noSchedule",
  scheduleAlreadyExists: "Validation.scheduleAlreadyExists",
  scheduleConflict: "Validation.scheduleConflict",
  sessionNotFound: "Admin.sessions.notFound",
};

/**
 * Turns a failed request into the state a form shows: a message at the top and
 * translated errors under the fields. `t` is useTranslations() (all messages).
 *
 * Returns { status: "error", message, fieldErrors? }.
 */
export function errorToActionState(error, t) {
  if (!(error instanceof ApiError)) {
    console.error(error);
    return { status: "error", message: t("ErrorPage.body") };
  }

  let fieldErrors;
  if (error.fieldErrors) {
    fieldErrors = {};
    for (const [field, codes] of Object.entries(error.fieldErrors)) {
      fieldErrors[field] = [codes]
        .flat()
        .map((code) =>
          t.has(`Validation.${code}`)
            ? t(`Validation.${code}`)
            : t("Validation.invalid"),
        );
    }
  }

  const key =
    ERROR_MESSAGES[error.code] ?? (fieldErrors && "Validation.fixErrors");
  return {
    status: "error",
    message: key ? t(key, error.params) : t("ErrorPage.body"),
    fieldErrors,
  };
}
