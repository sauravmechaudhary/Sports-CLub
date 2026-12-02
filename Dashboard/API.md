# Sports Club Dashboard – API contract

This is the REST API the frontend expects. A backend that implements it can replace the
built-in mock (set `VITE_USE_MOCK=false` and `VITE_API_URL` in `.env`).

The mock in [`src/api/mock/server.js`](src/api/mock/server.js) implements every endpoint below
and is the reference for edge cases. Every call the frontend makes is in
[`src/api/endpoints.js`](src/api/endpoints.js).

## Conventions

| Topic        | Rule                                                                                                                                                 |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base URL     | `VITE_API_URL`, e.g. `http://localhost:8080/api`. Paths below are relative to it.                                                                    |
| Format       | JSON request and response bodies (`Content-Type: application/json`), except the export download.                                                     |
| Auth         | `Authorization: Bearer <token>`, using the token returned by `POST /auth/login`.                                                                     |
| Instants     | ISO 8601 strings in UTC: `"2026-11-16T16:00:00.000Z"`.                                                                                               |
| Dates        | `"YYYY-MM-DD"` strings for values without a time (`dateOfBirth`, `validFrom`, …).                                                                    |
| Times        | `"HH:mm"` in **Europe/Helsinki** wall-clock time (weekly schedules, session edits).                                                                  |
| Empty values | `null`, never `""`. The frontend already turns empty form fields into `null`.                                                                        |
| No content   | Endpoints marked **204** return no body.                                                                                                             |
| CORS         | The browser app runs on another origin in development (`http://localhost:5173`): allow it, including the `Authorization` and `Content-Type` headers. |

Times matter: a class at 18:00 must stay at 18:00 Helsinki time when daylight saving time
changes, so convert Helsinki date + time to UTC **per date** (see `clubTimeToUtc()` in
`src/lib/time.js` and `expandWeeklySlot()` in `src/api/mock/recurrence.js`).

### Errors

Every error response has this shape:

```json
{
  "error": "<code>",
  "fieldErrors": { "email": ["emailTaken"] },
  "params": { "count": 2 }
}
```

`fieldErrors` and `params` are optional. The frontend translates codes into messages
(`src/api/errors.js`), so the backend never sends display text.

| Status | When                                                                                       |
| ------ | ------------------------------------------------------------------------------------------ |
| 400    | Malformed request or query string (`"validation"`), or `"invalidLink"`.                    |
| 401    | Missing, invalid or expired token (`"unauthorized"`). The frontend then logs the user out. |
| 403    | Logged in, but the role isn't allowed (`"forbidden"`), or the login errors below.          |
| 404    | Not found (`"notFound"`, `"personNotFound"`, `"sessionNotFound"`).                         |
| 409    | A business rule blocks the change (codes listed per endpoint).                             |
| 422    | Field validation failed: `"error": "validation"` with `fieldErrors`.                       |

`fieldErrors` values are keys of the `Validation` section in `src/i18n/en.json`: `required`,
`tooLong`, `email`, `emailTaken`, `passwordTooShort`, `phone`, `date`, `time`,
`endAfterStart`, `dateRange`, `rangeTooLong`, `nameTaken`, `wrongPassword`,
`weekdayRequired`, `selectAtLeastOne`, `notAnInstructor`, `notGroupInstructor`,
`consentRequired`, `invalid`.

**Validate everything again on the server.** The browser checks (the Zod schemas in
`src/schemas/`) only give quick feedback and can be bypassed.

### Roles and permissions

The frontend hides pages a role can't use, but **the backend must check permissions on every
request**: the access column below is the rule.

| Role         | Can                                                                                |
| ------------ | ---------------------------------------------------------------------------------- |
| `ADMIN`      | Everything.                                                                        |
| `INSTRUCTOR` | Own calendar, own profile, `/teaching` and participant lists of groups they teach. |
| `MEMBER`     | Own calendar and own profile.                                                      |

User statuses: `PENDING` (signed up, can't log in), `ACTIVE`, `PAUSED` (can't log in),
`REMOVED` (soft-deleted; can't log in). Only `ACTIVE` users have a working token: pausing,
removing or changing a password must invalidate the user's existing tokens.

### Shared shapes

```ts
User = { id, firstName, lastName, email, role }; // the logged-in user
PersonRef = { id, firstName, lastName };
NameRef = { id, name };
GroupRef = { id, name, discipline: NameRef, level: NameRef };
Role = "ADMIN" | "INSTRUCTOR" | "MEMBER";
UserStatus = "PENDING" | "ACTIVE" | "PAUSED" | "REMOVED";
SessionStatus = "SCHEDULED" | "CANCELLED";
```

Lists of people are sorted by last name, then first name; groups and disciplines by name;
levels by `sortOrder`.

---

## Auth

| Method | Path                    | Access | Body                  | Response                                  |
| ------ | ----------------------- | ------ | --------------------- | ----------------------------------------- |
| POST   | `/auth/login`           | public | `{ email, password }` | `{ token, user: User }`                   |
| POST   | `/auth/logout`          | user   | –                     | 204 (invalidate this token)               |
| GET    | `/auth/me`              | user   | –                     | `User`                                    |
| POST   | `/auth/signup`          | public | see below             | 201 `{ id }`                              |
| POST   | `/auth/forgot-password` | public | `{ email }`           | 204, **always** (don't reveal who exists) |
| POST   | `/auth/reset-password`  | public | `{ token, password }` | 204                                       |

- **Login errors**: wrong email or password → 401 `invalidCredentials` (same answer for an
  unknown email). Correct password but `PENDING` → 403 `accountPending`, `PAUSED` → 403
  `accountPaused`. Emails are case-insensitive (store them lower-case).
- **Sign-up body**: `{ firstName, lastName, email, phone|null, password, disciplineIds: string[], gdprConsent: true }`.
  Creates a `MEMBER` with status `PENDING`, stores `gdprConsentAt` and the discipline
  interests, and emails the active admins. Duplicate email → 422 `fieldErrors.email = ["emailTaken"]`.
- **Password links**: forgot-password emails an `ACTIVE` user a single-use link to
  `<frontend>/reset-password?token=<token>` (valid 60 minutes; links sent by admins: 7 days).
  Store only a hash of the token. Using a link invalidates the user's other links and logs
  them out everywhere. Unknown, used or expired token → 400 `invalidLink`.
- Passwords: at least 8 characters, at most 128. Hash them (e.g. argon2id); never return them.
- **Google sign-in: not built yet.** The login page has a "Continue with Google" button, but
  for now it only tells people to use their email and password. Once the backend supports
  Google (for example through Supabase Auth's Google provider), it should end the same way
  as `POST /auth/login`: give the frontend a `token` for the `User`. Only people the club
  already knows (or who then go through the normal `PENDING` approval) should get in.

## Disciplines and levels

| Method | Path                     | Access | Body                    | Response                                       |
| ------ | ------------------------ | ------ | ----------------------- | ---------------------------------------------- |
| GET    | `/disciplines`           | public | –                       | `[{ id, name, description, classGroupCount }]` |
| GET    | `/levels`                | user   | –                       | `[{ id, name, sortOrder, classGroupCount }]`   |
| POST   | `/admin/disciplines`     | ADMIN  | `{ name, description }` | 201 discipline                                 |
| PATCH  | `/admin/disciplines/:id` | ADMIN  | `{ name, description }` | discipline                                     |
| DELETE | `/admin/disciplines/:id` | ADMIN  | –                       | 204                                            |
| POST   | `/admin/levels`          | ADMIN  | `{ name, sortOrder }`   | 201 level                                      |
| PATCH  | `/admin/levels/:id`      | ADMIN  | `{ name, sortOrder }`   | level                                          |
| DELETE | `/admin/levels/:id`      | ADMIN  | –                       | 204                                            |

`GET /disciplines` is public because the sign-up form lists them. Names are unique
(→ 422 `fieldErrors.name = ["nameTaken"]`). Deleting one that class groups use → 409
`disciplineInUse` / `levelInUse` with `params: { count }`.

## Calendar

`GET /calendar/events?start=<ISO>&end=<ISO>[&disciplineId=&levelId=&instructorId=]` – user

Returns the sessions that overlap `start`–`end` (`startsAt < end` and `endsAt > start`) **and
that the user may see**:

- `ADMIN`: every session.
- `INSTRUCTOR`: sessions they teach (also as a substitute) and sessions of groups they are
  enrolled in.
- `MEMBER`: sessions of groups they are enrolled in.

The optional filters only narrow that set down. Reject ranges longer than ~100 days (400).
Response, sorted by start time (the shape FullCalendar uses):

```json
[
  {
    "id": "ses_1",
    "title": "Longsword Intermediate",
    "start": "2026-11-17T16:00:00.000Z",
    "end": "2026-11-17T18:00:00.000Z",
    "extendedProps": {
      "classGroupId": "grp_1",
      "discipline": "German Longsword",
      "level": "Intermediate",
      "instructor": "Mikko Virtanen",
      "location": "Suvilahdenkatu 10, Helsinki",
      "status": "SCHEDULED",
      "note": null,
      "canViewParticipants": false
    }
  }
]
```

`instructor` is a full name or `null`. `canViewParticipants` is true for admins, the session's
instructor and the group's instructors.

## Own profile

| Method | Path                | Access | Body                               | Response |
| ------ | ------------------- | ------ | ---------------------------------- | -------- |
| GET    | `/profile`          | user   | –                                  | below    |
| PATCH  | `/profile/contact`  | user   | `{ phone, emergencyContact }`      | 204      |
| POST   | `/profile/password` | user   | `{ currentPassword, newPassword }` | 204      |

`GET /profile` → `{ id, firstName, lastName, email, phone, role, status, dateOfBirth, emergencyContact, createdAt, enrollments: GroupRef[], teachingGroups: GroupRef[] }`.

People may only change their own phone and emergency contact. Changing the password checks
`currentPassword` (wrong → 422 `fieldErrors.currentPassword = ["wrongPassword"]`) and then
logs the user out everywhere, including the current token.

## Teaching

| Method | Path                   | Access            | Response |
| ------ | ---------------------- | ----------------- | -------- |
| GET    | `/teaching`            | INSTRUCTOR        | below    |
| GET    | `/teaching/groups/:id` | INSTRUCTOR, ADMIN | below    |

`GET /teaching` →

```ts
{
  groups:   [{ id, name, location, discipline: NameRef, level: NameRef, participantCount }], // groups they teach
  upcoming: [{ id, startsAt, endsAt, status, classGroup: { id, name, location } }]        // next 10 sessions they teach
}
```

`GET /teaching/groups/:id` → `{ id, name, discipline, level, participants: [{ id, firstName, lastName, email, phone, emergencyContact }] }`
with only `ACTIVE` participants and no other personal data. Instructors get 403 unless they
teach the group or have taught one of its sessions as a substitute.

## People (admins)

All endpoints: `ADMIN` only.

| Method | Path                              | Body             | Response                                      |
| ------ | --------------------------------- | ---------------- | --------------------------------------------- |
| GET    | `/admin/people`                   | –                | `{ items, total, page, pageCount }`           |
| GET    | `/admin/people/pending-count`     | –                | `{ count }`                                   |
| GET    | `/admin/people/:id`               | –                | person (below)                                |
| POST   | `/admin/people`                   | details + `role` | 201 `{ id }`                                  |
| PATCH  | `/admin/people/:id`               | details          | 204                                           |
| PATCH  | `/admin/people/:id/role`          | `{ role }`       | 204                                           |
| POST   | `/admin/people/:id/approve`       | –                | 204 (`PENDING` → `ACTIVE`, email the person)  |
| POST   | `/admin/people/:id/pause`         | –                | 204 (`ACTIVE` → `PAUSED`)                     |
| POST   | `/admin/people/:id/reactivate`    | –                | 204 (`PAUSED`/`REMOVED` → `ACTIVE`)           |
| POST   | `/admin/people/:id/remove`        | –                | 204 (`PENDING`/`ACTIVE`/`PAUSED` → `REMOVED`) |
| POST   | `/admin/people/:id/anonymize`     | –                | 204                                           |
| POST   | `/admin/people/:id/password-link` | –                | 204                                           |
| GET    | `/admin/instructors`              | –                | `PersonRef[]` (active instructors)            |

- **List query**: `q` (every word must match first name, last name or email,
  case-insensitive, including ä/ö/å), `role`, `status` (without it, `REMOVED` people are
  hidden), `disciplineId` (trains it, teaches it, or chose it at sign-up), `page` (20 per
  page). Items: `{ id, firstName, lastName, email, phone, role, status }`.
- **Person**: `{ id, firstName, lastName, email, phone, role, status, dateOfBirth, emergencyContact, gdprConsentAt, approvedAt, createdAt, interests: NameRef[], teachingGroups: GroupRef[], enrollments: GroupRef[] }`.
- **Details** body: `{ firstName, lastName, email, phone, dateOfBirth, emergencyContact }`.
  Creating makes an `ACTIVE` account and emails a 7-day "choose your password" link.
  Duplicate email → 422 `emailTaken`. Editing a `REMOVED` person → 409 `isRemoved`.
- **Status changes**: not allowed from the current status → 409 `invalidStatusChange`.
  Admins can't change their own role or status → 409 `notYourself` (so one admin always
  remains). Leaving `ACTIVE` logs the person out everywhere.
- **Role**: an instructor who still teaches groups can't lose the role → 409
  `stillTeaching` with `params: { count }`.
- **Anonymize** (GDPR erasure): only for `REMOVED` people (else 409 `removeFirst`). Keep the
  record, but set the name to "Removed person", the email to a unique dummy address, clear
  phone, birth date and emergency contact, and delete interests, enrollments, teaching
  assignments and password links.
- **Password link**: only for `ACTIVE` people (else 409 `mustBeActive`).

## Class groups (admins)

All endpoints: `ADMIN` only.

| Method | Path                                          | Body                      | Response                                          |
| ------ | --------------------------------------------- | ------------------------- | ------------------------------------------------- |
| GET    | `/admin/groups`                               | –                         | list (below)                                      |
| GET    | `/admin/groups/:id`                           | –                         | group (below)                                     |
| POST   | `/admin/groups`                               | group fields              | 201 `{ id }`                                      |
| PATCH  | `/admin/groups/:id`                           | group fields              | 204                                               |
| DELETE | `/admin/groups/:id`                           | –                         | 204 (with its schedule, enrollments and sessions) |
| POST   | `/admin/groups/:id/instructors`               | `{ instructorId }`        | 204                                               |
| DELETE | `/admin/groups/:id/instructors/:instructorId` | –                         | 204                                               |
| GET    | `/admin/groups/:id/enrollable`                | –                         | `[{ id, firstName, lastName, role }]`             |
| POST   | `/admin/groups/:id/enrollments`               | `{ memberIds: string[] }` | `{ count }` (added)                               |
| POST   | `/admin/groups/:id/enrollments/remove`        | `{ memberIds: string[] }` | `{ count }` (removed)                             |
| POST   | `/admin/groups/:id/schedule`                  | schedule (below)          | 204                                               |
| DELETE | `/admin/groups/:id/schedule/:ruleId`          | –                         | 204                                               |
| POST   | `/admin/groups/:id/sessions/generate`         | `{ from, to }`            | `{ created, skipped }`                            |

- **Group fields**: `{ name, description, location, disciplineId, levelId, isActive }`.
- **List item**: `{ id, name, isActive, discipline, level, participantCount, instructors: PersonRef[], schedule: [{ id, weekday, startTime, endTime }] }`,
  active groups first.
- **Group**: `{ id, name, description, location, isActive, discipline, level, instructors: PersonRef[], participants: [{ id, firstName, lastName, email, role, status }], schedule: [{ id, weekday, startTime, endTime, validFrom, validUntil, instructor: PersonRef|null }], upcomingSessions: [{ id, startsAt, endsAt, status, instructor: PersonRef|null }] }`
  (the next 8 sessions).
- **Instructors**: must be an `ACTIVE` `INSTRUCTOR` (else 422 `fieldErrors.instructorId = ["notAnInstructor"]`).
  Adding one removes them from the group's participants. Removing one clears them as the
  default instructor of the group's schedule.
- **Enrollable / enroll**: active members and instructors who aren't in the group and don't
  teach it. Ignore other ids; skip people already enrolled.
- **Schedule** body: `{ weekdays: number[] (1 = Monday … 7 = Sunday), startTime, endTime, validFrom, validUntil|null, instructorId|null }`
  creates one rule per weekday. The default instructor must teach the group (else 422
  `notGroupInstructor`). Removing a rule keeps the sessions already created.
- **Generate sessions** for every rule and every matching date in `from`–`to` (inclusive,
  at most 366 days), within each rule's `validFrom`/`validUntil`. Running it again must not
  create duplicates: remember the rule id and date of each generated session and skip
  existing ones, even sessions that were moved or cancelled since. No rules → 409 `noSchedule`.

## Sessions (admins)

All endpoints: `ADMIN` only.

| Method | Path                          | Body         | Response                                      |
| ------ | ----------------------------- | ------------ | --------------------------------------------- |
| GET    | `/admin/sessions`             | –            | `{ items, from, to, total, page, pageCount }` |
| GET    | `/admin/sessions/:id`         | –            | session (below)                               |
| PATCH  | `/admin/sessions/:id`         | edit (below) | 204                                           |
| POST   | `/admin/sessions/:id/cancel`  | –            | 204                                           |
| POST   | `/admin/sessions/:id/restore` | –            | 204                                           |
| POST   | `/admin/sessions/bulk-add`    | (below)      | `{ created, skipped }`                        |
| POST   | `/admin/sessions/bulk-remove` | (below)      | `{ sessions, rules }`                         |

- **List query**: `from`, `to` (Helsinki dates, inclusive; default today and today + 27
  days), `groupId`, `status`, `page` (25 per page). Items: `{ id, startsAt, endsAt, status, classGroup: NameRef, instructor: PersonRef|null }`.
- **Session**: `{ id, startsAt, endsAt, status, note, instructorId, instructor: PersonRef|null, regularInstructor: PersonRef|null, classGroup: GroupRef & { location } }`.
  `regularInstructor` is the default instructor of the rule the session was generated from.
- **Edit** body: `{ date, startTime, endTime, instructorId|null, note|null }` in Helsinki time.
  Setting another instructor makes them a substitute; they must be an `ACTIVE` `INSTRUCTOR`
  (else 422 `notAnInstructor`). Unknown session → 404 `sessionNotFound`.

### By weekday (admin calendar)

These change every session on some weekdays at once, e.g. "remove all Monday sessions"
or "add Wednesday sessions for the autumn". Weekdays are numbers, 1 = Monday … 7 = Sunday,
and a session's weekday is that of its start in Helsinki time.

- **Bulk add** body: `{ classGroupId, weekdays: number[], startTime, endTime, from, to, instructorId|null }`
  (`from`–`to` inclusive, at most 366 days). For each weekday it adds a weekly rule to the
  group (valid `from`–`to`; an identical rule is reused instead of copied) and creates a
  session on every matching date. Dates where the group already has a session at an
  overlapping time are skipped and counted in `skipped`, so sending it twice creates
  nothing new. The instructor must teach the group (else 422 `notGroupInstructor`).
  Audit action `session.bulkAdd` on the `ClassGroup`.
- **Bulk remove** body: `{ weekdays: number[], classGroupId|null, startTime|null, endTime|null, from, to|null, mode: "delete"|"cancel", endSchedule: boolean, dryRun?: boolean }`.
  Matches the sessions on those weekdays from `from` to `to` (`to: null` = every later
  session), in one group or (`classGroupId: null`) all groups. `startTime` / `endTime`
  ("HH:mm", Helsinki, both optional) narrow it to sessions that start at or after
  `startTime` and end by `endTime` (if both are given, `endTime` must be later, else 422
  `endAfterStart`). `delete` removes them,
  `cancel` sets `SCHEDULED` ones to `CANCELLED`. With `endSchedule` the dates `from`–`to`
  are also taken out of the weekly rules on those weekdays, and within those times
  (a rule is shortened, split in two around the gap, or deleted), so generating sessions again won't recreate them.
  The response counts the matched sessions and weekly rules. With `dryRun: true` nothing
  changes; the frontend uses it to ask the admin to confirm the numbers first.
  Audit action `session.bulkRemove`.

## Export (admins)

`GET /admin/export?dataset=<dataset>&format=<csv|xml|json>[&from=YYYY-MM-DD&to=YYYY-MM-DD]` – ADMIN

Returns a file with `Content-Disposition: attachment; filename="ehms-<dataset>-<YYYY-MM-DD>.<format>"`.
The frontend downloads it with `fetch` (to send the token) and reads the file name from that
header.

- Datasets: `members`, `instructors`, `admins`, `classGroups`, `enrollments`, `sessions`.
  `from`/`to` apply only to `sessions` (default: the current month).
- CSV: UTF-8 with BOM, comma-separated, CRLF line endings, header row; text cells starting
  with `= + - @` get a leading `'`. XML: `<ehmsExport dataset=… generatedAt=… timeZone=… count=…>`
  with one element per row. JSON: `{ dataset, generatedAt, timeZone, count, items }`.
- Columns per dataset are in `exportTable()` in `src/api/mock/server.js`. **Never include
  passwords, hashes or tokens.**

## Audit log (admins)

`GET /admin/audit-log?page=` – ADMIN → `{ items, page, pageCount }` (50 per page, newest first).
Items: `{ id, action, entityType, entityId, details, createdAt, actor: PersonRef|null }`.

Record an entry for every admin change, every sign-up, password change and export:
`action` is `"<entity>.<verb>"` (e.g. `user.approve`, `classGroup.generateSessions`,
`session.cancel`, `export.download`), `entityType` is `User`, `ClassGroup`, `ClassSession`,
`Discipline`, `Level` or `Export`. `details` holds what changed (for people only the names of
changed fields, not the personal data itself); `actor` is `null` for system actions.
