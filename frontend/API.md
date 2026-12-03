# API contract (for the backend developer)

The frontend calls these routes. Build the backend so the routes, JSON shapes and error codes match, and the frontend will work without changes.

Until the backend is ready, the frontend uses a fake backend in `src/mock/mockApi.js`. It follows this document exactly, so you can read it as a working example of every route.

**Switch to your backend:** in `.env` set `VITE_USE_MOCK=false`. Vite sends every `/api/...` call to `http://localhost:3001` (see `vite.config.js`). Run your server on port 3001, or change the port there. (Note: `backend/src/server.js` currently listens on port 5000 by default, so one of the two has to change.)

---

## Login

Every route except `/dev/*`, `POST /messages` and `GET /disciplines/:art/photos` needs a logged-in user. The frontend sends one of these headers:

| Mode (`VITE_AUTH_MODE`) | Header | What the server does |
|---|---|---|
| `dev` | `Authorization: Dev leo@sportsclub.fi` | Find the user with that email |
| `firebase` | `Authorization: Bearer <Firebase ID token>` | Check the token with `firebase-admin` (`verifyIdToken`), then find the user by Firebase uid or email. New email → create a member at level 1 |

- No or bad header → `401 { "error": "not_logged_in" }`
- Email not in the database (dev mode) → `401 { "error": "unknown_user" }`
- User's status is `out` → `403 { "error": "account_out" }`
- Wrong role → `403 { "error": "forbidden" }`

## Errors

Always `{ "error": "<code>" }` with a 4xx/5xx status. The frontend translates the code (see `errors` in `src/locales/en.json`). Codes:

`not_logged_in` `unknown_user` `account_out` `forbidden` `not_found` `invalid_input` `level_too_low` `session_full` `session_past` `already_signed` `open_request_exists` `max_level` `instructor_cant_teach` `email_exists` `cant_remove_self` `file_too_large` `server_error`

---

## Data shapes

There is only one sport (longsword), so sessions have no sport field.

**Levels:** `1` Beginner, `2` Intermediate, `3` Advanced. Level `3` is the highest.

**User**
```json
{ "id": 6, "email": "member@sportsclub.fi", "name": "Leo Hämäläinen", "role": "member",
  "level": 2, "maxLevel": null, "status": "active", "createdAt": "2024-09-02T10:00:00Z" }
```
`role`: `member` | `instructor` | `admin`. `maxLevel` is the highest level an instructor teaches (null for others). `status`: `active` | `out`.

**Session** (a training)
```json
{ "id": 12, "date": "2026-10-27", "start": "18:00", "end": "19:30", "level": 3, "capacity": 12,
  "instructor": { "id": 3, "name": "Sanna Korhonen" },
  "signups": [ { "userId": 6, "name": "Leo Hämäläinen", "attended": false } ] }
```
Dates are `"YYYY-MM-DD"` strings, times `"HH:MM"`.

**Level request**
```json
{ "id": 1, "memberId": 7, "instructorId": 2, "fromLevel": 1, "toLevel": 2,
  "note": "I can do all the basic cuts.", "status": "pending",
  "createdAt": "2026-10-24T10:00:00Z", "verifiedAt": null, "decidedAt": null,
  "member": { "id": 7, "name": "Emma Koskinen", "level": 1 },
  "instructor": { "id": 2, "name": "Mikko Laine" },
  "attendedCount": 9 }
```
`status`: `pending` (waiting for instructor) → `verified` (waiting for admin) → `approved`. Instructor or admin can set `rejected`. `attendedCount` = how many trainings the member has attended in total.

**Message** (contact form)
```json
{ "id": 1, "name": "Pekka Aalto", "email": "pekka@example.com", "topic": "membership", "text": "...", "createdAt": "..." }
```
`topic`: `general` | `membership` | `training`.

---

## Routes

All routes start with `/api`.

### Own account
| Method | Route | Who | Body | Returns |
|---|---|---|---|---|
| GET | `/me` | any | – | User |
| PATCH | `/me` | any | `{ name }` | User |

### Trainings
| Method | Route | Who | Body / query | Returns |
|---|---|---|---|---|
| GET | `/sessions?from=YYYY-MM-DD&to=YYYY-MM-DD&mine=1` | any | all query params optional. `mine=1`: instructor → own sessions, member → sessions they signed up for | Session[] sorted by date, start |
| POST | `/sessions` | admin | `{ date, start, end, level, capacity, instructorId }` | Session (201) |
| DELETE | `/sessions/:id` | admin | – | 204 |
| POST | `/sessions/:id/signup` | member | – | `{ ok: true }` (201) |
| DELETE | `/sessions/:id/signup` | member | – | 204 |
| PATCH | `/sessions/:id/attendance` | the session's instructor, or admin | `{ userId, attended }` | `{ ok: true }` |

Sign-up rules: not in the past (`session_past`), member level ≥ session level (`level_too_low`), not already signed (`already_signed`), not full (`session_full`).
New session rule: instructor's `maxLevel` ≥ session level (`instructor_cant_teach`).

### Level-up flow
| Method | Route | Who | Body | Returns |
|---|---|---|---|---|
| GET | `/level-requests` | any | – | LevelRequest[] newest first. Member: own. Instructor: sent to them. Admin: all |
| POST | `/level-requests` | member | `{ instructorId, note }` | LevelRequest (201) |
| DELETE | `/level-requests/:id` | member | – | 204 (only own, only `pending`) |
| PATCH | `/level-requests/:id/verify` | instructor it was sent to | – | LevelRequest (`pending` → `verified`) |
| PATCH | `/level-requests/:id/decline` | instructor it was sent to | – | LevelRequest (`pending` → `rejected`) |
| PATCH | `/level-requests/:id/approve` | admin | – | LevelRequest (`verified` → `approved`) **and set the member's level to `toLevel`** |
| PATCH | `/level-requests/:id/reject` | admin | – | LevelRequest (`verified` → `rejected`) |

New request rules: member not already level 3 (`max_level`), no other `pending`/`verified` request (`open_request_exists`), instructor's `maxLevel` ≥ member level + 1 (`instructor_cant_teach`). `fromLevel` = current level, `toLevel` = current + 1.

### General
| Method | Route | Who | Body | Returns |
|---|---|---|---|---|
| GET | `/instructors` | any | – | User[] (active instructors, by name) |
| POST | `/messages` | anyone, no login | `{ name, email, topic, text }` | Message (201) |

### Admin (all need role `admin`)
| Method | Route | Body / query | Returns |
|---|---|---|---|
| GET | `/admin/users?role=member` | `role` optional | User[] by name |
| PATCH | `/admin/users/:id` | any of `{ status, level, maxLevel }` | User |
| DELETE | `/admin/users/:id` | – | 204. Also delete their sign-ups, requests, and (instructor) their sessions. Not yourself (`cant_remove_self`) |
| POST | `/admin/instructors` | `{ name, email, maxLevel }` | User (201). If the email exists, turn that user into an instructor |
| GET | `/admin/messages` | – | Message[] newest first |
| GET | `/admin/stats` | – | see below |
| GET | `/admin/export/signups.csv` | – | CSV text (`Content-Type: text/csv`) |

`/admin/stats` returns:
```json
{ "activeMembers": 10, "outMembers": 2, "instructors": 4, "pendingLevelUps": 1,
  "byLevel": [ { "level": 1, "sessions": 36, "signups": 210 }, { "level": 2, "sessions": 18, "signups": 120 },
               { "level": 3, "sessions": 18, "signups": 60 } ],
  "attendance": { "pastSignups": 140, "attended": 118 } }
```
`pendingLevelUps` = requests with status `verified`. `attendance` counts only sessions before today.

CSV columns: `date,start,end,level,instructor,member,member_email,attended` (`attended` = `yes`/`no`).

### Discipline photos (the admin adds them, everyone sees them)

The "What we teach" pop-up on the Home and About pages has a picture slider for each of the 7 arts.
The **admin** adds and removes the photos in the **Dashboard** (Admin → Disciplines); every visitor of the
website sees them, without logging in. When an art has no photos, the website shows its default pictures
(`public/gallery/<art>-1.jpg`, `-2.jpg`).

`:art` is one of `longsword` `sidesword` `rapier` `saber` `messer` `gekiken` `wrestling` (the keys in
`src/data/clubInfo.js` → `DISCIPLINES`). Anything else → `404 not_found`.

**Photo**
```json
{ "id": 3, "url": "https://<storage>/discipline-photos/rapier/3.jpg", "alt": "Rapier sparring at the Tuesday training", "createdAt": "2026-12-02T15:10:00Z" }
```
`url` must be a public `https://` address (or a path starting with `/` on the same server) that the browser can load
without login. `alt` = short description for screen readers (max 200 characters, can be empty).

| Method | Route | Who | Body | Returns |
|---|---|---|---|---|
| GET | `/disciplines/:art/photos` | **anyone, no login** | – | Photo[] newest first (`[]` if none) |
| POST | `/admin/disciplines/:art/photos` | admin | `multipart/form-data`: `photo` (JPG, PNG or WebP, max 5 MB), `alt` (text, optional) | Photo (201) |
| DELETE | `/admin/disciplines/:art/photos/:id` | admin | – | 204 |

- Wrong file type or no file → `400 invalid_input`. File too big → `413 file_too_large`. Not admin → `403 forbidden`.
- Store the file in public storage (for example a public Supabase Storage bucket `discipline-photos`) and save
  the row in the database. Best size for the slider: **1200 × 520 px** (landscape); bigger photos are cropped to fit.
- The fake backend accepts JSON `{ "url": "data:image/jpeg;base64,...", "alt": "..." }` instead of a file upload,
  so the website can be tried without a server.

### Dev mode only (`AUTH_MODE=dev` on the server)
| Method | Route | Body | Returns |
|---|---|---|---|
| GET | `/dev/users` | – | `[{ email, name, role }]` of active users (login page shortcut list) |
| POST | `/dev/signup` | `{ name, email }` | User (201), new member at level 1. `email_exists` if taken |

---

## Suggested database tables

- **User**: id, firebaseUid (unique, nullable), email (unique), name, role, level, maxLevel, status, createdAt
- **Session**: id, date, start, end, level, capacity, instructorId → User
- **Signup**: id, sessionId → Session, userId → User, attended, createdAt. Unique (sessionId, userId)
- **LevelRequest**: id, memberId → User, instructorId → User, fromLevel, toLevel, note, status, createdAt, verifiedAt, decidedAt
- **Message**: id, name, email, topic, text, createdAt
- **DisciplinePhoto**: id, discipline (`longsword` … `wrestling`), url, alt, storagePath, uploadedBy → User, createdAt

Demo people and the weekly timetable are in `seed()` in `src/mock/mockApi.js`. Copy them into your seed script so both sides show the same data.
