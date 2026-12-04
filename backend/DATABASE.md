# Supabase Database Requirements

## Public training visibility

Required database columns:

- class_groups.is_public: BOOLEAN NOT NULL DEFAULT TRUE
- class_sessions.is_public: BOOLEAN NOT NULL DEFAULT TRUE

Public sessions must be scheduled and public,
and belong to active, public groups.

The next-training endpoint excludes past and started sessions.

The update_class_session RPC includes an optional
p_is_public BOOLEAN DEFAULT NULL parameter.

Existing RPC validation, permissions and audit logging
must be preserved.

## Instructor profiles

Required additional profiles columns:

- avatar_path: TEXT
- avatar_updated_at: TIMESTAMPTZ
- bio_en: TEXT
- bio_fi: TEXT
- public_profile_consent: BOOLEAN NOT NULL DEFAULT FALSE
- is_public_instructor: BOOLEAN NOT NULL DEFAULT FALSE

Biographies have a maximum length of 500 characters each.

Public instructor eligibility requires:

- Role INSTRUCTOR
- Status ACTIVE
- Publication consent
- Administrator publication approval

## Photograph storage

- Bucket: profile-avatars
- Visibility: Private
- Maximum file size: 5 MiB
- Formats: JPG, JPEG, PNG, WebP and GIF

Photographs are validated and processed by the backend.
Public photograph access requires publication eligibility.

Never expose the Supabase secret key to either frontend.

## Public API endpoints

- GET /api/public/next-training
- GET /api/public/instructors
- GET /api/public/instructors/:id/avatar

## Development ports

- Backend: 5000
- Public website: 5173
- Dashboard: 5174

## Enrollment requests

Members and instructors can discover available public class
groups and submit enrollment requests.

Requests are reviewed by assigned instructors through the
Dashboard. Administrator direct enrollment remains available.

Required table: public.enrollment_requests

Columns:

- id: UUID PRIMARY KEY DEFAULT gen_random_uuid()
- member_id: UUID NOT NULL, references profiles
- class_group_id: UUID NOT NULL, references class_groups
- status: TEXT NOT NULL DEFAULT 'PENDING'
- requested_at: TIMESTAMPTZ NOT NULL DEFAULT now()
- reviewed_by: UUID, references profiles
- resolved_at: TIMESTAMPTZ
- rejection_reason: TEXT

Supported request statuses:

- PENDING
- APPROVED
- REJECTED
- WITHDRAWN

Only rejected requests may contain a rejection reason.
The rejection reason has a maximum length of 500 characters.

Pending requests must not have a reviewer or resolution time.
Resolved requests must have a resolution time.

Member and class group foreign keys use ON DELETE CASCADE.
The reviewer foreign key uses ON DELETE SET NULL.

Required indexes:

- Partial unique index on member_id and class_group_id
  where status = 'PENDING'.
- Index on member_id and requested_at.
- Index on class_group_id, status and requested_at.

The partial unique index prevents simultaneous pending
requests for the same member and class group.

Rejected and withdrawn requests remain in request history.
Eligible members may submit a new request afterward.

## Enrollment workflow RPCs

Required database functions:

### request_group_enrollment

Parameters:

- p_group_id UUID
- p_actor_id UUID

Validates the applicant, class group availability,
instructor availability and existing enrollment state.

Prevents duplicate pending requests and requests to groups
the applicant already teaches or attends.

Creates a pending enrollment request and audit record
within the database transaction.

### review_enrollment_request

Parameters:

- p_request_id UUID
- p_actor_id UUID
- p_decision TEXT
- p_rejection_reason TEXT DEFAULT NULL

Supported decisions are APPROVED and REJECTED.

The database function validates the reviewer, request state
and applicable enrollment eligibility.

Approval creates the enrollment without duplicating an
existing enrollment.

Rejection resolves the request without creating an enrollment.

The database function supports authorized administrators
and assigned instructors. The teaching HTTP review endpoint
is restricted to instructors.

A reviewer cannot approve or reject their own request.

Request resolution, enrollment creation and audit logging
are performed within the database transaction.

### withdraw_enrollment_request

Parameters:

- p_request_id UUID
- p_actor_id UUID

Allows an eligible applicant to withdraw their own pending
request.

Resolved requests cannot be withdrawn again.

Withdrawal and audit logging are performed within the
database transaction.

### Enrollment audit actions

- enrollmentRequest.create
- enrollmentRequest.approve
- enrollmentRequest.reject
- enrollmentRequest.withdraw

Entity type: EnrollmentRequest

## Attendance recording

Attendance is recorded by active instructors assigned to
the relevant class group.

Only completed, non-cancelled sessions are eligible.

A completed session is a session with status SCHEDULED
whose end time is not later than the current time.

Attendance eligibility requires an enrollment in the same
class group that existed when the session started.

Required table: public.session_attendance

Columns:

- id: UUID PRIMARY KEY DEFAULT gen_random_uuid()
- session_id: UUID NOT NULL
- enrollment_id: UUID NOT NULL
- class_group_id: UUID NOT NULL
- status: TEXT NOT NULL
- recorded_by: UUID
- recorded_at: TIMESTAMPTZ NOT NULL DEFAULT now()
- updated_at: TIMESTAMPTZ NOT NULL DEFAULT now()

Stored attendance statuses:

- PRESENT
- ABSENT

UNMARKED is represented by the absence of an attendance row.

Required constraints:

- Unique session_id and enrollment_id combination.
- Attendance status restricted to PRESENT or ABSENT.
- updated_at must not precede recorded_at.
- Composite session_id and class_group_id foreign key.
- Composite enrollment_id and class_group_id foreign key.
- recorded_by references profiles with ON DELETE SET NULL.

The composite foreign keys require unique constraints on:

- class_sessions(id, class_group_id)
- enrollments(id, class_group_id)

The composite foreign keys prevent attendance records
from referencing enrollments belonging to another group.

Session and enrollment foreign keys use ON DELETE CASCADE.

Deleting a session or enrollment therefore removes its
associated attendance records. Attendance retention must
be reviewed before production deployment.

## Attendance recording RPC

Required function: public.save_session_attendance

Parameters:

- p_session_id UUID
- p_actor_id UUID
- p_entries JSONB

Each entry contains an enrollmentId and status.

Supported input statuses:

- PRESENT
- ABSENT
- UNMARKED

The maximum submission size is 500 entries.

The function validates instructor authorization,
session eligibility, enrollment ownership, enrollment
timing, attendance statuses and duplicate entries.

Invalid submissions must not partially update attendance.

Repeated submissions of an unchanged status are idempotent.

Corrections update the existing attendance record.
Setting UNMARKED removes the corresponding attendance row.

Successful responses include:

- success
- sessionId
- changed
- unchanged

Attendance audit action: attendance.update

Entity type: SessionAttendance

Entity ID: Session UUID

Audit details include the session, class group, enrollment,
previous attendance status and new attendance status.

Unchanged attendance entries do not generate additional
attendance update audits.

Attendance mutations and their audit records are written
within the database transaction.

## NEW member progression

Required additional enrollment column:

- track_new_member: BOOLEAN NOT NULL DEFAULT TRUE

Existing enrollments were grandfathered during the
development database update by setting this column to FALSE.

New enrollments default to TRUE.

NEW member status is tracked independently for each
class group enrollment.

A tracked member remains NEW until they have attended
five distinct eligible completed sessions in that group.

Only PRESENT attendance counts toward progression.

ABSENT, UNMARKED, future and cancelled sessions do not count.

Repeated attendance submissions for the same session
must not increase the attendance count.

Correcting attendance or cancelling a previously counted
session can restore NEW status.

Required database view:

public.enrollment_attendance_summary

View columns:

- enrollment_id
- member_id
- class_group_id
- enrolled_at
- track_new_member
- attended_count
- is_new
- remaining_attendances

The view calculates attendance progression dynamically.

The NEW condition is:

    track_new_member AND attended_count < 5

For tracked enrollments, remaining attendance is:

    GREATEST(0, 5 - attended_count)

Grandfathered enrollments are exempt from NEW tracking
and have zero remaining attendances.

The Dashboard displays NEW in English and UUSI in Finnish,
with a five-session progress indicator.

The badge and progress indicator disappear after the
five-session requirement is satisfied.

The backend view remains the source of truth for progression.

## Enrollment and attendance API endpoints

All endpoints below require authentication.

### Member enrollment endpoints

- GET /api/member/available-groups
- GET /api/member/enrollment-requests
- POST /api/member/groups/:id/request
- POST /api/member/enrollment-requests/:id/withdraw

Accessible to eligible active MEMBER and INSTRUCTOR accounts.

Members can only access and withdraw their own requests.

### Instructor enrollment endpoints

- GET /api/teaching/enrollment-requests
- POST /api/teaching/enrollment-requests/:id/review

Restricted to eligible active instructors and their
authorized class groups.

### Instructor attendance endpoints

- GET /api/teaching/groups/:id/attendance-sessions
- GET /api/teaching/sessions/:id/attendance
- POST /api/teaching/sessions/:id/attendance

Restricted to active instructors assigned to the class group.

Administrators and ordinary members cannot access these
attendance endpoints.

Attendance session lists support pagination.

Attendance sheets expose eligible participant names,
member and enrollment identifiers, enrollment timestamps,
attendance statuses and totals.

### Existing participant endpoint

- GET /api/teaching/groups/:id

Existing participant authorization remains in place.

Additional participant response fields:

- enrollmentId
- trackNewMember
- attendedCount
- isNew
- remainingAttendances

The existing participant contact fields are preserved.

## Enrollment and attendance security

Row-level security is enabled on:

- public.enrollment_requests
- public.session_attendance

Direct anonymous and authenticated client access is denied.

The backend uses the Supabase service role after verifying
the authenticated user and application-level authorization.

Required service_role table privileges:

- enrollment_requests: SELECT, INSERT, UPDATE
- session_attendance: SELECT

Attendance mutations must use the authorized attendance RPC.

The enrollment workflow RPCs use SECURITY INVOKER.

The attendance recording RPC uses SECURITY DEFINER with
an explicitly empty search_path.

RPC execution is restricted to service_role among the
application database roles.

Execution must not be available to PUBLIC, anon or
authenticated roles.

The enrollment_attendance_summary view uses
security_invoker = true.

Only service_role has SELECT access to the attendance
summary view among the application database roles.

### Group instructor row-lock permission

The enrollment review function uses row locking when
validating instructor assignments.

The development database required:

    GRANT UPDATE (id)
    ON TABLE public.group_instructors
    TO service_role;

This column-level privilege permits the required row lock
without granting unrestricted table-level UPDATE access.

It also technically permits modification of the id column.
It is not a lock-only privilege.

Review this permission and the locking design before
production deployment.

### Backend protections

- Authentication and active-account validation.
- Role-based authorization.
- Class group assignment authorization.
- Request ownership validation.
- Attendance payload and batch validation.
- Private, no-store response caching.
- Rate limiting on enrollment and attendance mutations.
- Database constraints and transactional audit logging.

Never expose the service role or Supabase secret key
to either frontend.

## Development verification

The enrollment request workflow was tested through
database transactions, live backend requests and the
Dashboard.

Attendance verification covered:

- Missing and invalid authentication tokens.
- Administrator and member access denial.
- Assigned and unassigned instructor authorization.
- Completed, future and cancelled session eligibility.
- Attendance pagination and participant privacy.
- PRESENT, ABSENT and UNMARKED recording.
- Duplicate submission handling.
- Attendance corrections.
- Invalid payload and cross-group enrollment rejection.
- Transactional audit records.
- Five-session NEW member progression.
- Independent progression across class groups.
- Existing-member grandfathering.
- English and Finnish Dashboard functionality.
- Mobile layouts and horizontal overflow checks.

The dedicated temporary attendance sessions, associated
attendance records and six test attendance audit records
were removed after development testing.

Existing class groups, accounts and enrollments were
preserved.

Development cleanup must not be interpreted as permission
to delete genuine production audit history.

## Deployment notes

Database and storage changes have already been applied
to the existing development Supabase project.

This document is a requirements reference, not a complete
database migration or fresh-install script.

A separate Supabase project requires the existing schema,
RPC definitions, permissions and RLS configuration.

## Remaining work

- Dynamic weekly schedule (assigned to another developer).
- Google authentication integration.
- Final production security and regression review.
- Remove temporary test accounts before deployment.
- Rotate exposed credentials for retained accounts.
- Review photograph cleanup during anonymization.
- Review profile update and audit logging atomicity.
- Review production rate limiting and proxy configuration.
- Review concurrent attendance edits and conflict detection.
- Review attendance roster consistency during concurrent changes.
- Review unsaved attendance changes during global navigation.
- Review attendance history retention and cascade deletion.
- Review attendance RPC concurrency and failure rollback tests.
- Review group instructor column-level UPDATE permission.
- Review stale enrollment requests and direct enrollment interactions.
- Review enrollment request reason cleanup during anonymization.
- Review instructor assignment changes during request approval.
- Review inactive and paused account edge cases.
- Review instructor name visibility in authenticated class discovery.
- Review frontend bundle size and code splitting.
- Create reproducible database migrations for new environments.
- Implement administrator-managed discipline photographs using Supabase Storage, protected upload/delete endpoints and public gallery retrieval.
