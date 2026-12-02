import { fullName } from "@/lib/names";
import {
  CLUB_TIME_ZONE,
  addDays,
  clubTimeToUtc,
  endOfMonth,
  startOfMonth,
  todayInClubTime,
  utcToClubTime,
  weekdayOf,
} from "@/lib/time";

import { toCsv, toJson, toXml } from "./export";
import { getDb, newId, nowIso, saveDb } from "./db";
import { expandWeeklySlot, generateSessions } from "./recurrence";

/**
 * An in-browser stand-in for the backend, implementing the endpoints in API.md.
 * mockFetch() has the same signature as fetch() and returns a real Response, so the
 * rest of the app can't tell the difference.
 *
 * It mirrors the server rules (who may see what, status changes, audit log), but it is
 * NOT secure: everything runs in the browser and passwords are stored in plain text.
 */

const LATENCY_MS = 150;
const PEOPLE_PAGE_SIZE = 20;
const SESSIONS_PAGE_SIZE = 25;
const AUDIT_PAGE_SIZE = 50;
const RESET_LINK_MINUTES = 60;
const INVITE_LINK_MINUTES = 7 * 24 * 60;
const WEEKDAYS_SHORT = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// ---- Responses and errors ----

class HttpError extends Error {
  constructor(status, error, extra = {}) {
    super(error);
    this.status = status;
    this.body = { error, ...extra };
  }
}

const fail = (status, error, params) =>
  new HttpError(status, error, params ? { params } : {});
const fieldError = (field, code) =>
  new HttpError(422, "validation", { fieldErrors: { [field]: [code] } });
const notFound = (error = "notFound") => new HttpError(404, error);

// Handlers return created(data) for "201 Created" responses.
const CREATED = Symbol("created");
const created = (data) => ({ [CREATED]: data });

function json(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// ---- Small helpers ----

const byId = (rows, id) => rows.find((row) => row.id === id) ?? null;
const compareText = (a, b) => a.localeCompare(b, "fi");
const byName = (a, b) =>
  compareText(a.lastName, b.lastName) || compareText(a.firstName, b.firstName);

function paginate(items, page, size) {
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const current = Math.max(1, Number.parseInt(page, 10) || 1);
  return {
    items: items.slice((current - 1) * size, current * size),
    total: items.length,
    page: current,
    pageCount,
  };
}

function personRef(db, id) {
  const user = id ? byId(db.users, id) : null;
  return user
    ? { id: user.id, firstName: user.firstName, lastName: user.lastName }
    : null;
}

function nameRef(row) {
  return row ? { id: row.id, name: row.name } : null;
}

function groupRef(db, group) {
  return {
    id: group.id,
    name: group.name,
    discipline: nameRef(byId(db.disciplines, group.disciplineId)),
    level: nameRef(byId(db.levels, group.levelId)),
  };
}

function viewerOf(user) {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
  };
}

function audit(db, actor, action, entityType, entityId = null, details = null) {
  db.auditLog.push({
    id: newId("aud"),
    actorId: actor?.id ?? null,
    action,
    entityType,
    entityId,
    details,
    createdAt: nowIso(),
  });
}

/** Instead of sending email, the mock prints it to the browser console. */
function sendMail(to, subject, text) {
  console.info(`[mock email] To: ${to}\nSubject: ${subject}\n\n${text}`);
}

function createPasswordLink(db, userId, minutes) {
  const token = newId("pwd") + newId("x");
  db.passwordTokens.push({
    token,
    userId,
    expiresAt: new Date(Date.now() + minutes * 60_000).toISOString(),
    usedAt: null,
  });
  return `${window.location.origin}/reset-password?token=${token}`;
}

/** Logs a user out on every device (password change, pause, removal). */
function revokeLogins(db, userId) {
  db.authTokens = db.authTokens.filter((t) => t.userId !== userId);
}

const groupsTaughtBy = (db, userId) =>
  db.groupInstructors.filter((gi) => gi.instructorId === userId);
const enrollmentsOf = (db, userId) =>
  db.enrollments.filter((e) => e.memberId === userId);
const isGroupInstructor = (db, groupId, userId) =>
  db.groupInstructors.some(
    (gi) => gi.classGroupId === groupId && gi.instructorId === userId,
  );
const participantCount = (db, groupId) =>
  db.enrollments.filter((e) => e.classGroupId === groupId).length;

function sortGroupRefs(refs) {
  return refs.sort((a, b) => compareText(a.name, b.name));
}

// ---- Routing ----

const routes = [];

/**
 * Registers an endpoint. `access` is "public", "user" (any logged-in person) or a list
 * of roles, e.g. ["ADMIN"].
 */
function route(method, pattern, access, handler) {
  const keys = [];
  const regex = new RegExp(
    `^${pattern.replace(/:(\w+)/g, (_, key) => {
      keys.push(key);
      return "([^/]+)";
    })}$`,
  );
  routes.push({ method, regex, keys, access, handler });
}

export async function mockFetch(url, init = {}) {
  await new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
  const { pathname, searchParams } = new URL(url, "http://mock.local");
  const method = (init.method ?? "GET").toUpperCase();
  const token = (init.headers?.Authorization ?? "").replace(/^Bearer\s+/, "");
  const body = init.body ? JSON.parse(init.body) : {};
  const db = getDb();

  for (const r of routes) {
    const match = r.method === method && r.regex.exec(pathname);
    if (!match) continue;
    const params = Object.fromEntries(
      r.keys.map((key, i) => [key, decodeURIComponent(match[i + 1])]),
    );

    const login = db.authTokens.find((t) => t.token === token);
    const user = login ? byId(db.users, login.userId) : null;
    const viewer = user?.status === "ACTIVE" ? user : null;
    if (r.access !== "public" && !viewer)
      return json(401, { error: "unauthorized" });
    if (Array.isArray(r.access) && !r.access.includes(viewer.role)) {
      return json(403, { error: "forbidden" });
    }

    try {
      const query = Object.fromEntries(searchParams);
      const result = r.handler({ db, viewer, params, query, body, token });
      saveDb();
      if (result instanceof Response) return result;
      if (result === undefined) return new Response(null, { status: 204 });
      if (CREATED in Object(result)) return json(201, result[CREATED]);
      return json(200, result);
    } catch (error) {
      if (error instanceof HttpError) return json(error.status, error.body);
      console.error("[mock api]", error);
      return json(500, { error: "server" });
    }
  }
  return json(404, { error: "notFound" });
}

// ======================================================================
// Auth
// ======================================================================

route("POST", "/auth/login", "public", ({ db, body }) => {
  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();
  const user = db.users.find((u) => u.email === email);
  if (!user || user.password !== body.password)
    throw fail(401, "invalidCredentials");
  if (user.status === "PENDING") throw fail(403, "accountPending");
  if (user.status === "PAUSED") throw fail(403, "accountPaused");
  if (user.status !== "ACTIVE") throw fail(401, "invalidCredentials");

  const token = newId("tok") + newId("x");
  db.authTokens.push({ token, userId: user.id, createdAt: nowIso() });
  return { token, user: viewerOf(user) };
});

route("POST", "/auth/logout", "user", ({ db, token }) => {
  db.authTokens = db.authTokens.filter((t) => t.token !== token);
});

route("GET", "/auth/me", "user", ({ viewer }) => viewerOf(viewer));

route("POST", "/auth/signup", "public", ({ db, body }) => {
  const email = String(body.email).trim().toLowerCase();
  if (db.users.some((u) => u.email === email))
    throw fieldError("email", "emailTaken");
  if (body.gdprConsent !== true)
    throw fieldError("gdprConsent", "consentRequired");

  const user = {
    id: newId("usr"),
    firstName: body.firstName,
    lastName: body.lastName,
    email,
    phone: body.phone ?? null,
    password: body.password,
    role: "MEMBER",
    status: "PENDING",
    dateOfBirth: null,
    emergencyContact: null,
    gdprConsentAt: nowIso(),
    approvedAt: null,
    createdAt: nowIso(),
  };
  db.users.push(user);
  for (const disciplineId of body.disciplineIds ?? []) {
    if (byId(db.disciplines, disciplineId))
      db.interests.push({ userId: user.id, disciplineId });
  }
  audit(db, user, "user.signUp", "User", user.id);
  for (const admin of db.users.filter(
    (u) => u.role === "ADMIN" && u.status === "ACTIVE",
  )) {
    sendMail(
      admin.email,
      "New Sports Club Dashboard sign-up waiting for approval",
      `${fullName(user)} (${user.email}) has signed up.\n${window.location.origin}/admin/people?status=PENDING`,
    );
  }
  return created({ id: user.id });
});

route("POST", "/auth/forgot-password", "public", ({ db, body }) => {
  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();
  const user = db.users.find((u) => u.email === email);
  // Same answer whether or not the account exists.
  if (user?.status === "ACTIVE") {
    const link = createPasswordLink(db, user.id, RESET_LINK_MINUTES);
    sendMail(
      user.email,
      "Reset your Sports Club Dashboard password",
      `Hi ${user.firstName},\n\n${link}`,
    );
  }
});

route("POST", "/auth/reset-password", "public", ({ db, body }) => {
  const row = db.passwordTokens.find((t) => t.token === body.token);
  if (!row || row.usedAt || row.expiresAt < nowIso())
    throw fail(400, "invalidLink");
  const user = byId(db.users, row.userId);
  user.password = body.password;
  // Using one link invalidates all the user's other links and logs them out everywhere.
  for (const t of db.passwordTokens)
    if (t.userId === user.id && !t.usedAt) t.usedAt = nowIso();
  revokeLogins(db, user.id);
  audit(db, user, "user.setPassword", "User", user.id);
});

// ======================================================================
// Disciplines and levels
// ======================================================================

const groupCount = (db, field, id) =>
  db.groups.filter((g) => g[field] === id).length;

route("GET", "/disciplines", "public", ({ db }) =>
  db.disciplines
    .map((d) => ({
      ...d,
      classGroupCount: groupCount(db, "disciplineId", d.id),
    }))
    .sort((a, b) => compareText(a.name, b.name)),
);

route("GET", "/levels", "user", ({ db }) =>
  db.levels
    .map((l) => ({ ...l, classGroupCount: groupCount(db, "levelId", l.id) }))
    .sort((a, b) => a.sortOrder - b.sortOrder || compareText(a.name, b.name)),
);

function catalogRoutes(path, table, entity, field, inUseCode, pick) {
  const nameTaken = (db, name, exceptId) =>
    db[table].some(
      (row) =>
        row.name.toLowerCase() === name.toLowerCase() && row.id !== exceptId,
    );

  route("POST", `/admin/${path}`, ["ADMIN"], ({ db, viewer, body }) => {
    if (nameTaken(db, body.name)) throw fieldError("name", "nameTaken");
    const row = { id: newId(entity.slice(0, 3).toLowerCase()), ...pick(body) };
    db[table].push(row);
    audit(
      db,
      viewer,
      `${entity.toLowerCase()}.create`,
      entity,
      row.id,
      pick(body),
    );
    return created(row);
  });

  route(
    "PATCH",
    `/admin/${path}/:id`,
    ["ADMIN"],
    ({ db, viewer, params, body }) => {
      const row = byId(db[table], params.id);
      if (!row) throw notFound();
      if (nameTaken(db, body.name, row.id))
        throw fieldError("name", "nameTaken");
      Object.assign(row, pick(body));
      audit(
        db,
        viewer,
        `${entity.toLowerCase()}.update`,
        entity,
        row.id,
        pick(body),
      );
      return row;
    },
  );

  route("DELETE", `/admin/${path}/:id`, ["ADMIN"], ({ db, viewer, params }) => {
    const row = byId(db[table], params.id);
    if (!row) throw notFound();
    const count = groupCount(db, field, row.id);
    if (count > 0) throw fail(409, inUseCode, { count });
    db[table] = db[table].filter((r) => r.id !== row.id);
    if (table === "disciplines")
      db.interests = db.interests.filter((i) => i.disciplineId !== row.id);
    audit(db, viewer, `${entity.toLowerCase()}.delete`, entity, row.id, {
      name: row.name,
    });
  });
}

catalogRoutes(
  "disciplines",
  "disciplines",
  "Discipline",
  "disciplineId",
  "disciplineInUse",
  (b) => ({ name: b.name, description: b.description ?? null }),
);
catalogRoutes("levels", "levels", "Level", "levelId", "levelInUse", (b) => ({
  name: b.name,
  sortOrder: Number(b.sortOrder),
}));

// ======================================================================
// Calendar
// ======================================================================

/**
 * Which sessions a person may see:
 * - ADMIN: every session.
 * - INSTRUCTOR: sessions they teach (also as a substitute) and sessions of groups they
 *   train in as a participant.
 * - MEMBER: sessions of the groups they are enrolled in.
 */
function canSeeSession(db, viewer, session) {
  if (viewer.role === "ADMIN") return true;
  const enrolled = db.enrollments.some(
    (e) => e.classGroupId === session.classGroupId && e.memberId === viewer.id,
  );
  if (viewer.role === "INSTRUCTOR")
    return session.instructorId === viewer.id || enrolled;
  return enrolled;
}

route("GET", "/calendar/events", "user", ({ db, viewer, query }) => {
  const { start, end, disciplineId, levelId, instructorId } = query;
  const invalid =
    !start ||
    !end ||
    Number.isNaN(Date.parse(start)) ||
    Number.isNaN(Date.parse(end));
  // No calendar view spans more than ~6 weeks; this stops huge requests.
  if (invalid || Date.parse(end) - Date.parse(start) > 100 * 86_400_000) {
    throw fail(400, "validation");
  }
  const startIso = new Date(start).toISOString();
  const endIso = new Date(end).toISOString();

  return (
    db.sessions
      .filter((s) => s.startsAt < endIso && s.endsAt > startIso)
      .filter((s) => canSeeSession(db, viewer, s))
      .map((s) => ({ session: s, group: byId(db.groups, s.classGroupId) }))
      // Filters only narrow down what the viewer is already allowed to see.
      .filter(
        ({ group }) => !disciplineId || group.disciplineId === disciplineId,
      )
      .filter(({ group }) => !levelId || group.levelId === levelId)
      .filter(
        ({ session }) => !instructorId || session.instructorId === instructorId,
      )
      .sort((a, b) => a.session.startsAt.localeCompare(b.session.startsAt))
      .map(({ session, group }) => {
        const instructor = personRef(db, session.instructorId);
        return {
          id: session.id,
          title: group.name,
          start: session.startsAt,
          end: session.endsAt,
          extendedProps: {
            classGroupId: group.id,
            discipline: byId(db.disciplines, group.disciplineId)?.name ?? "",
            level: byId(db.levels, group.levelId)?.name ?? "",
            instructor: instructor ? fullName(instructor) : null,
            location: group.location,
            status: session.status,
            note: session.note,
            canViewParticipants:
              viewer.role === "ADMIN" ||
              session.instructorId === viewer.id ||
              isGroupInstructor(db, group.id, viewer.id),
          },
        };
      })
  );
});

// ======================================================================
// Own profile
// ======================================================================

route("GET", "/profile", "user", ({ db, viewer }) => ({
  id: viewer.id,
  firstName: viewer.firstName,
  lastName: viewer.lastName,
  email: viewer.email,
  phone: viewer.phone,
  role: viewer.role,
  status: viewer.status,
  dateOfBirth: viewer.dateOfBirth,
  emergencyContact: viewer.emergencyContact,
  createdAt: viewer.createdAt,
  enrollments: sortGroupRefs(
    enrollmentsOf(db, viewer.id).map((e) =>
      groupRef(db, byId(db.groups, e.classGroupId)),
    ),
  ),
  teachingGroups: sortGroupRefs(
    groupsTaughtBy(db, viewer.id).map((gi) =>
      groupRef(db, byId(db.groups, gi.classGroupId)),
    ),
  ),
}));

route("PATCH", "/profile/contact", "user", ({ db, viewer, body }) => {
  viewer.phone = body.phone ?? null;
  viewer.emergencyContact = body.emergencyContact ?? null;
  audit(db, viewer, "user.updateOwnContact", "User", viewer.id);
});

route("POST", "/profile/password", "user", ({ db, viewer, body }) => {
  if (viewer.password !== body.currentPassword) {
    throw fieldError("currentPassword", "wrongPassword");
  }
  viewer.password = body.newPassword;
  revokeLogins(db, viewer.id);
  audit(db, viewer, "user.changeOwnPassword", "User", viewer.id);
});

// ======================================================================
// Teaching
// ======================================================================

route("GET", "/teaching", ["INSTRUCTOR"], ({ db, viewer }) => {
  const now = nowIso();
  return {
    groups: groupsTaughtBy(db, viewer.id)
      .map((gi) => byId(db.groups, gi.classGroupId))
      .map((group) => ({
        ...groupRef(db, group),
        location: group.location,
        participantCount: participantCount(db, group.id),
      }))
      .sort((a, b) => compareText(a.name, b.name)),
    upcoming: db.sessions
      .filter((s) => s.instructorId === viewer.id && s.startsAt >= now)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .slice(0, 10)
      .map((s) => {
        const group = byId(db.groups, s.classGroupId);
        return {
          id: s.id,
          startsAt: s.startsAt,
          endsAt: s.endsAt,
          status: s.status,
          classGroup: {
            id: group.id,
            name: group.name,
            location: group.location,
          },
        };
      }),
  };
});

/** For the group's instructors (also substitutes) and admins; anyone else gets 403. */
route(
  "GET",
  "/teaching/groups/:id",
  ["INSTRUCTOR", "ADMIN"],
  ({ db, viewer, params }) => {
    const group = byId(db.groups, params.id);
    if (viewer.role === "INSTRUCTOR") {
      const teaches =
        isGroupInstructor(db, params.id, viewer.id) ||
        db.sessions.some(
          (s) => s.classGroupId === params.id && s.instructorId === viewer.id,
        );
      if (!teaches) throw fail(403, "forbidden");
    }
    if (!group) throw notFound();
    return {
      ...groupRef(db, group),
      // Only what an instructor needs during training: no birth dates.
      participants: db.enrollments
        .filter((e) => e.classGroupId === group.id)
        .map((e) => byId(db.users, e.memberId))
        .filter((u) => u.status === "ACTIVE")
        .sort(byName)
        .map((u) => ({
          id: u.id,
          firstName: u.firstName,
          lastName: u.lastName,
          email: u.email,
          phone: u.phone,
          emergencyContact: u.emergencyContact,
        })),
    };
  },
);

// ======================================================================
// People
// ======================================================================

route("GET", "/admin/people", ["ADMIN"], ({ db, query }) => {
  const terms = (query.q ?? "")
    .toLocaleLowerCase("fi")
    .split(/\s+/)
    .filter(Boolean);
  const people = db.users
    .filter((u) => (query.role ? u.role === query.role : true))
    // Removed people are hidden unless explicitly asked for.
    .filter((u) =>
      query.status ? u.status === query.status : u.status !== "REMOVED",
    )
    // Every word must match the first name, last name or email.
    .filter((u) =>
      terms.every((term) =>
        [u.firstName, u.lastName, u.email].some((v) =>
          v.toLocaleLowerCase("fi").includes(term),
        ),
      ),
    )
    .filter((u) => {
      if (!query.disciplineId) return true;
      const groupIds = [
        ...enrollmentsOf(db, u.id).map((e) => e.classGroupId),
        ...groupsTaughtBy(db, u.id).map((gi) => gi.classGroupId),
      ];
      return (
        groupIds.some(
          (id) => byId(db.groups, id)?.disciplineId === query.disciplineId,
        ) ||
        db.interests.some(
          (i) => i.userId === u.id && i.disciplineId === query.disciplineId,
        )
      );
    })
    .sort(byName)
    .map(({ id, firstName, lastName, email, phone, role, status }) => ({
      id,
      firstName,
      lastName,
      email,
      phone,
      role,
      status,
    }));
  return paginate(people, query.page, PEOPLE_PAGE_SIZE);
});

route("GET", "/admin/people/pending-count", ["ADMIN"], ({ db }) => ({
  count: db.users.filter((u) => u.status === "PENDING").length,
}));

route("GET", "/admin/instructors", ["ADMIN"], ({ db }) =>
  db.users
    .filter((u) => u.role === "INSTRUCTOR" && u.status === "ACTIVE")
    .sort(byName)
    .map((u) => personRef(db, u.id)),
);

route("GET", "/admin/people/:id", ["ADMIN"], ({ db, params }) => {
  const u = byId(db.users, params.id);
  if (!u) throw notFound("personNotFound");
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    dateOfBirth: u.dateOfBirth,
    emergencyContact: u.emergencyContact,
    gdprConsentAt: u.gdprConsentAt,
    approvedAt: u.approvedAt,
    createdAt: u.createdAt,
    interests: db.interests
      .filter((i) => i.userId === u.id)
      .map((i) => nameRef(byId(db.disciplines, i.disciplineId)))
      .filter(Boolean),
    teachingGroups: sortGroupRefs(
      groupsTaughtBy(db, u.id).map((gi) =>
        groupRef(db, byId(db.groups, gi.classGroupId)),
      ),
    ),
    enrollments: sortGroupRefs(
      enrollmentsOf(db, u.id).map((e) =>
        groupRef(db, byId(db.groups, e.classGroupId)),
      ),
    ),
  };
});

const PERSON_FIELDS = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "dateOfBirth",
  "emergencyContact",
];

route("POST", "/admin/people", ["ADMIN"], ({ db, viewer, body }) => {
  const email = String(body.email).trim().toLowerCase();
  if (db.users.some((u) => u.email === email))
    throw fieldError("email", "emailTaken");
  const person = {
    id: newId("usr"),
    ...Object.fromEntries(PERSON_FIELDS.map((f) => [f, body[f] ?? null])),
    email,
    password: null, // chosen by the person through the emailed link
    role: body.role,
    status: "ACTIVE",
    gdprConsentAt: null,
    approvedAt: nowIso(),
    createdAt: nowIso(),
  };
  db.users.push(person);
  audit(db, viewer, "user.create", "User", person.id, { role: person.role });
  const link = createPasswordLink(db, person.id, INVITE_LINK_MINUTES);
  sendMail(
    person.email,
    "Your Sports Club Dashboard account",
    `Hi ${person.firstName},\n\nChoose your password: ${link}`,
  );
  return created({ id: person.id });
});

route(
  "PATCH",
  "/admin/people/:id",
  ["ADMIN"],
  ({ db, viewer, params, body }) => {
    const person = byId(db.users, params.id);
    if (!person) throw notFound("personNotFound");
    if (person.status === "REMOVED") throw fail(409, "isRemoved");
    const email = String(body.email).trim().toLowerCase();
    if (db.users.some((u) => u.email === email && u.id !== person.id)) {
      throw fieldError("email", "emailTaken");
    }
    const after = {
      ...Object.fromEntries(PERSON_FIELDS.map((f) => [f, body[f] ?? null])),
      email,
    };
    // Only the names of changed fields go to the audit log, not the personal data itself.
    const fields = PERSON_FIELDS.filter(
      (f) => String(person[f] ?? "") !== String(after[f] ?? ""),
    );
    Object.assign(person, after);
    audit(db, viewer, "user.update", "User", person.id, { fields });
  },
);

route(
  "PATCH",
  "/admin/people/:id/role",
  ["ADMIN"],
  ({ db, viewer, params, body }) => {
    if (params.id === viewer.id) throw fail(409, "notYourself");
    const person = byId(db.users, params.id);
    if (!person) throw notFound("personNotFound");
    if (person.role === body.role) return;
    const teaching = groupsTaughtBy(db, person.id).length;
    if (person.role === "INSTRUCTOR" && teaching > 0) {
      throw fail(409, "stillTeaching", { count: teaching });
    }
    audit(db, viewer, "user.changeRole", "User", person.id, {
      from: person.role,
      to: body.role,
    });
    person.role = body.role;
  },
);

/** Admins can't change their own status, so there is always an active admin left. */
function statusRoute(path, allowedFrom, to, action, after) {
  route(
    "POST",
    `/admin/people/:id/${path}`,
    ["ADMIN"],
    ({ db, viewer, params }) => {
      if (params.id === viewer.id) throw fail(409, "notYourself");
      const person = byId(db.users, params.id);
      if (!person) throw notFound("personNotFound");
      if (!allowedFrom.includes(person.status))
        throw fail(409, "invalidStatusChange");
      audit(db, viewer, action, "User", person.id, { from: person.status, to });
      person.status = to;
      if (to === "ACTIVE") person.approvedAt ??= nowIso();
      else revokeLogins(db, person.id);
      after?.(person);
    },
  );
}

statusRoute("approve", ["PENDING"], "ACTIVE", "user.approve", (person) =>
  sendMail(
    person.email,
    "Your Sports Club Dashboard account has been approved",
    `Hi ${person.firstName}, you can now log in.`,
  ),
);
statusRoute("pause", ["ACTIVE"], "PAUSED", "user.pause");
statusRoute("reactivate", ["PAUSED", "REMOVED"], "ACTIVE", "user.reactivate");
statusRoute(
  "remove",
  ["PENDING", "ACTIVE", "PAUSED"],
  "REMOVED",
  "user.remove",
);

/** GDPR erasure: wipes the personal data of a removed person but keeps the record. */
route(
  "POST",
  "/admin/people/:id/anonymize",
  ["ADMIN"],
  ({ db, viewer, params }) => {
    const person = byId(db.users, params.id);
    if (!person) throw notFound("personNotFound");
    if (person.status !== "REMOVED") throw fail(409, "removeFirst");
    Object.assign(person, {
      firstName: "Removed",
      lastName: "person",
      email: `removed-${person.id}@anonymized.invalid`,
      phone: null,
      dateOfBirth: null,
      emergencyContact: null,
      password: null,
    });
    db.interests = db.interests.filter((i) => i.userId !== person.id);
    db.enrollments = db.enrollments.filter((e) => e.memberId !== person.id);
    db.groupInstructors = db.groupInstructors.filter(
      (gi) => gi.instructorId !== person.id,
    );
    db.passwordTokens = db.passwordTokens.filter((t) => t.userId !== person.id);
    revokeLogins(db, person.id);
    audit(db, viewer, "user.anonymize", "User", person.id);
  },
);

route(
  "POST",
  "/admin/people/:id/password-link",
  ["ADMIN"],
  ({ db, viewer, params }) => {
    const person = byId(db.users, params.id);
    if (!person || person.status !== "ACTIVE") throw fail(409, "mustBeActive");
    const link = createPasswordLink(db, person.id, INVITE_LINK_MINUTES);
    sendMail(
      person.email,
      "Set your Sports Club Dashboard password",
      `Hi ${person.firstName},\n\n${link}`,
    );
    audit(db, viewer, "user.sendPasswordLink", "User", person.id);
  },
);

// ======================================================================
// Class groups
// ======================================================================

function getGroup(db, id) {
  const group = byId(db.groups, id);
  if (!group) throw notFound();
  return group;
}

const rulesOf = (db, groupId) =>
  db.rules
    .filter((r) => r.classGroupId === groupId)
    .sort(
      (a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime),
    );

const instructorsOf = (db, groupId) =>
  db.groupInstructors
    .filter((gi) => gi.classGroupId === groupId)
    .map((gi) => personRef(db, gi.instructorId))
    .sort(byName);

route("GET", "/admin/groups", ["ADMIN"], ({ db }) =>
  [...db.groups]
    .sort(
      (a, b) =>
        Number(b.isActive) - Number(a.isActive) || compareText(a.name, b.name),
    )
    .map((group) => ({
      ...groupRef(db, group),
      isActive: group.isActive,
      participantCount: participantCount(db, group.id),
      instructors: instructorsOf(db, group.id),
      schedule: rulesOf(db, group.id).map(
        ({ id, weekday, startTime, endTime }) => ({
          id,
          weekday,
          startTime,
          endTime,
        }),
      ),
    })),
);

route("GET", "/admin/groups/:id", ["ADMIN"], ({ db, params }) => {
  const group = getGroup(db, params.id);
  const now = nowIso();
  return {
    ...groupRef(db, group),
    description: group.description,
    location: group.location,
    isActive: group.isActive,
    instructors: instructorsOf(db, group.id),
    participants: db.enrollments
      .filter((e) => e.classGroupId === group.id)
      .map((e) => byId(db.users, e.memberId))
      .sort(byName)
      .map(({ id, firstName, lastName, email, role, status }) => ({
        id,
        firstName,
        lastName,
        email,
        role,
        status,
      })),
    schedule: rulesOf(db, group.id).map((r) => ({
      id: r.id,
      weekday: r.weekday,
      startTime: r.startTime,
      endTime: r.endTime,
      validFrom: r.validFrom,
      validUntil: r.validUntil,
      instructor: personRef(db, r.instructorId),
    })),
    upcomingSessions: db.sessions
      .filter((s) => s.classGroupId === group.id && s.startsAt >= now)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .slice(0, 8)
      .map((s) => ({
        id: s.id,
        startsAt: s.startsAt,
        endsAt: s.endsAt,
        status: s.status,
        instructor: personRef(db, s.instructorId),
      })),
  };
});

const GROUP_FIELDS = [
  "name",
  "description",
  "location",
  "disciplineId",
  "levelId",
  "isActive",
];
const pickGroup = (body) =>
  Object.fromEntries(GROUP_FIELDS.map((f) => [f, body[f] ?? null]));

route("POST", "/admin/groups", ["ADMIN"], ({ db, viewer, body }) => {
  const group = {
    id: newId("grp"),
    ...pickGroup(body),
    isActive: Boolean(body.isActive),
    createdAt: nowIso(),
  };
  db.groups.push(group);
  audit(db, viewer, "classGroup.create", "ClassGroup", group.id, {
    name: group.name,
  });
  return created({ id: group.id });
});

route(
  "PATCH",
  "/admin/groups/:id",
  ["ADMIN"],
  ({ db, viewer, params, body }) => {
    const group = getGroup(db, params.id);
    Object.assign(group, pickGroup(body), { isActive: Boolean(body.isActive) });
    audit(
      db,
      viewer,
      "classGroup.update",
      "ClassGroup",
      group.id,
      pickGroup(body),
    );
  },
);

/** Deletes the group with its schedule, enrollments and sessions. */
route("DELETE", "/admin/groups/:id", ["ADMIN"], ({ db, viewer, params }) => {
  const group = getGroup(db, params.id);
  const other = (row) => row.classGroupId !== group.id;
  db.groups = db.groups.filter((g) => g.id !== group.id);
  db.groupInstructors = db.groupInstructors.filter(other);
  db.enrollments = db.enrollments.filter(other);
  db.rules = db.rules.filter(other);
  db.sessions = db.sessions.filter(other);
  audit(db, viewer, "classGroup.delete", "ClassGroup", group.id, {
    name: group.name,
  });
});

route(
  "POST",
  "/admin/groups/:id/instructors",
  ["ADMIN"],
  ({ db, viewer, params, body }) => {
    const group = getGroup(db, params.id);
    const instructor = byId(db.users, body.instructorId);
    if (instructor?.role !== "INSTRUCTOR" || instructor.status !== "ACTIVE") {
      throw fieldError("instructorId", "notAnInstructor");
    }
    if (!isGroupInstructor(db, group.id, instructor.id)) {
      db.groupInstructors.push({
        classGroupId: group.id,
        instructorId: instructor.id,
      });
    }
    // Someone can't be a participant in a group they teach.
    db.enrollments = db.enrollments.filter(
      (e) => !(e.classGroupId === group.id && e.memberId === instructor.id),
    );
    audit(db, viewer, "classGroup.addInstructor", "ClassGroup", group.id, {
      instructorId: instructor.id,
    });
  },
);

route(
  "DELETE",
  "/admin/groups/:id/instructors/:instructorId",
  ["ADMIN"],
  ({ db, viewer, params }) => {
    const group = getGroup(db, params.id);
    db.groupInstructors = db.groupInstructors.filter(
      (gi) =>
        !(
          gi.classGroupId === group.id &&
          gi.instructorId === params.instructorId
        ),
    );
    // Rules that used them as the default instructor now have none.
    for (const rule of rulesOf(db, group.id)) {
      if (rule.instructorId === params.instructorId) rule.instructorId = null;
    }
    audit(db, viewer, "classGroup.removeInstructor", "ClassGroup", group.id, {
      instructorId: params.instructorId,
    });
  },
);

/** Active members and instructors who are not in the group and don't teach it. */
function enrollable(db, groupId) {
  return db.users.filter(
    (u) =>
      u.status === "ACTIVE" &&
      (u.role === "MEMBER" || u.role === "INSTRUCTOR") &&
      !db.enrollments.some(
        (e) => e.classGroupId === groupId && e.memberId === u.id,
      ) &&
      !isGroupInstructor(db, groupId, u.id),
  );
}

route("GET", "/admin/groups/:id/enrollable", ["ADMIN"], ({ db, params }) => {
  const group = getGroup(db, params.id);
  return enrollable(db, group.id)
    .sort((a, b) => compareText(a.role, b.role) || byName(a, b))
    .map((u) => ({ ...personRef(db, u.id), role: u.role }));
});

route(
  "POST",
  "/admin/groups/:id/enrollments",
  ["ADMIN"],
  ({ db, viewer, params, body }) => {
    const group = getGroup(db, params.id);
    const wanted = new Set(body.memberIds ?? []);
    const added = enrollable(db, group.id).filter((u) => wanted.has(u.id));
    for (const u of added) {
      db.enrollments.push({
        id: newId("enr"),
        memberId: u.id,
        classGroupId: group.id,
        enrolledAt: nowIso(),
      });
    }
    audit(db, viewer, "classGroup.enroll", "ClassGroup", group.id, {
      memberIds: added.map((u) => u.id),
    });
    return { count: added.length };
  },
);

route(
  "POST",
  "/admin/groups/:id/enrollments/remove",
  ["ADMIN"],
  ({ db, viewer, params, body }) => {
    const group = getGroup(db, params.id);
    const ids = new Set(body.memberIds ?? []);
    const before = db.enrollments.length;
    db.enrollments = db.enrollments.filter(
      (e) => !(e.classGroupId === group.id && ids.has(e.memberId)),
    );
    audit(db, viewer, "classGroup.unenroll", "ClassGroup", group.id, {
      memberIds: [...ids],
    });
    return { count: before - db.enrollments.length };
  },
);

route(
  "POST",
  "/admin/groups/:id/schedule",
  ["ADMIN"],
  ({ db, viewer, params, body }) => {
    const group = getGroup(db, params.id);
    const {
      weekdays,
      startTime,
      endTime,
      validFrom,
      validUntil,
      instructorId,
    } = body;
    if (instructorId && !isGroupInstructor(db, group.id, instructorId)) {
      throw fieldError("instructorId", "notGroupInstructor");
    }
    for (const weekday of weekdays) {
      db.rules.push({
        id: newId("rul"),
        classGroupId: group.id,
        weekday: Number(weekday),
        startTime,
        endTime,
        validFrom,
        validUntil: validUntil ?? null,
        instructorId: instructorId ?? null,
      });
    }
    audit(db, viewer, "classGroup.addSchedule", "ClassGroup", group.id, {
      weekdays,
      startTime,
      endTime,
      validFrom,
      validUntil,
      instructorId,
    });
  },
);

route(
  "DELETE",
  "/admin/groups/:id/schedule/:ruleId",
  ["ADMIN"],
  ({ db, viewer, params }) => {
    const group = getGroup(db, params.id);
    db.rules = db.rules.filter(
      (r) => !(r.id === params.ruleId && r.classGroupId === group.id),
    );
    audit(db, viewer, "classGroup.removeSchedule", "ClassGroup", group.id, {
      ruleId: params.ruleId,
    });
  },
);

route(
  "POST",
  "/admin/groups/:id/sessions/generate",
  ["ADMIN"],
  ({ db, viewer, params, body }) => {
    const group = getGroup(db, params.id);
    const rules = rulesOf(db, group.id);
    if (rules.length === 0) throw fail(409, "noSchedule");
    const counts = generateSessions(db, rules, body.from, body.to, newId);
    audit(db, viewer, "classGroup.generateSessions", "ClassGroup", group.id, {
      from: body.from,
      to: body.to,
      ...counts,
    });
    return counts;
  },
);

// ======================================================================
// Sessions
// ======================================================================

/** Without dates the list shows the next four weeks. */
route("GET", "/admin/sessions", ["ADMIN"], ({ db, query }) => {
  const from = query.from || todayInClubTime();
  const to = query.to || addDays(from, 27);
  const start = clubTimeToUtc(from, "00:00").toISOString();
  const end = clubTimeToUtc(addDays(to, 1), "00:00").toISOString();
  const sessions = db.sessions
    .filter((s) => s.startsAt >= start && s.startsAt < end)
    .filter((s) => !query.groupId || s.classGroupId === query.groupId)
    .filter((s) => !query.status || s.status === query.status)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map((s) => ({
      id: s.id,
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      status: s.status,
      classGroup: nameRef(byId(db.groups, s.classGroupId)),
      instructor: personRef(db, s.instructorId),
    }));
  return { ...paginate(sessions, query.page, SESSIONS_PAGE_SIZE), from, to };
});

function getSession(db, id) {
  const session = byId(db.sessions, id);
  if (!session) throw notFound("sessionNotFound");
  return session;
}

route("GET", "/admin/sessions/:id", ["ADMIN"], ({ db, params }) => {
  const s = getSession(db, params.id);
  const group = byId(db.groups, s.classGroupId);
  const rule = s.recurrenceRuleId ? byId(db.rules, s.recurrenceRuleId) : null;
  return {
    id: s.id,
    startsAt: s.startsAt,
    endsAt: s.endsAt,
    status: s.status,
    note: s.note,
    instructorId: s.instructorId,
    instructor: personRef(db, s.instructorId),
    regularInstructor: personRef(db, rule?.instructorId),
    classGroup: { ...groupRef(db, group), location: group.location },
  };
});

route(
  "PATCH",
  "/admin/sessions/:id",
  ["ADMIN"],
  ({ db, viewer, params, body }) => {
    const session = getSession(db, params.id);
    const { date, startTime, endTime, instructorId, note } = body;
    if (instructorId) {
      const instructor = byId(db.users, instructorId);
      if (instructor?.role !== "INSTRUCTOR" || instructor.status !== "ACTIVE") {
        throw fieldError("instructorId", "notAnInstructor");
      }
    }
    audit(db, viewer, "session.update", "ClassSession", session.id, {
      date,
      startTime,
      endTime,
      instructorId,
      previousInstructorId: session.instructorId,
    });
    // recurrenceRuleId and occurrenceDate stay, so generating again won't duplicate it.
    Object.assign(session, {
      startsAt: clubTimeToUtc(date, startTime).toISOString(),
      endsAt: clubTimeToUtc(date, endTime).toISOString(),
      instructorId: instructorId ?? null,
      note: note ?? null,
    });
  },
);

for (const [path, status, action] of [
  ["cancel", "CANCELLED", "session.cancel"],
  ["restore", "SCHEDULED", "session.restore"],
]) {
  route(
    "POST",
    `/admin/sessions/:id/${path}`,
    ["ADMIN"],
    ({ db, viewer, params }) => {
      const session = getSession(db, params.id);
      session.status = status;
      audit(db, viewer, action, "ClassSession", session.id);
    },
  );
}

// ---- Changing every session on some weekdays at once (admin calendar) ----

const MAX_BULK_DAYS = 366;

/** Helsinki weekday (1 = Monday … 7 = Sunday) a session takes place on. */
const sessionWeekday = (session) =>
  weekdayOf(utcToClubTime(session.startsAt).date);

/** Whether a weekly rule is valid on any date from `from` to `to` (null = no end). */
const ruleOverlaps = (rule, from, to) =>
  (rule.validUntil === null || rule.validUntil >= from) &&
  (to === null || rule.validFrom <= to);

/**
 * Takes the dates `from`–`to` (to null = every later date) out of a weekly rule: it is
 * shortened, split in two around the gap, or deleted when nothing is left.
 */
function cutRule(db, rule, from, to) {
  const keepBefore = rule.validFrom < from;
  const keepAfter =
    to !== null && (rule.validUntil === null || rule.validUntil > to);
  if (keepBefore && keepAfter) {
    const after = { ...rule, id: newId("rul"), validFrom: addDays(to, 1) };
    db.rules.push(after);
    // Sessions already created after the gap now belong to the second part, so creating
    // sessions again still recognises them and makes no duplicates.
    for (const session of db.sessions) {
      if (session.recurrenceRuleId === rule.id && session.occurrenceDate > to) {
        session.recurrenceRuleId = after.id;
      }
    }
    rule.validUntil = addDays(from, -1);
  } else if (keepBefore) {
    rule.validUntil = addDays(from, -1);
  } else if (keepAfter) {
    rule.validFrom = addDays(to, 1);
  } else {
    db.rules = db.rules.filter((r) => r.id !== rule.id);
  }
}

/**
 * Adds weekly times for one class group on the chosen weekdays (valid from–to) and
 * creates their sessions. Dates where the group already has a session at an overlapping
 * time are skipped, so sending the same request twice creates nothing new.
 */
route("POST", "/admin/sessions/bulk-add", ["ADMIN"], ({ db, viewer, body }) => {
  const { classGroupId, startTime, endTime, from, to } = body;
  const weekdays = [...new Set((body.weekdays ?? []).map(Number))];
  const instructorId = body.instructorId ?? null;
  const group = byId(db.groups, classGroupId);
  if (!group) throw fieldError("classGroupId", "required");
  if (weekdays.length === 0) throw fieldError("weekdays", "weekdayRequired");
  if (!(endTime > startTime)) throw fieldError("endTime", "endAfterStart");
  if (!(to >= from)) throw fieldError("to", "dateRange");
  if ((Date.parse(to) - Date.parse(from)) / 86_400_000 > MAX_BULK_DAYS) {
    throw fieldError("to", "rangeTooLong");
  }
  if (instructorId && !isGroupInstructor(db, group.id, instructorId)) {
    throw fieldError("instructorId", "notGroupInstructor");
  }

  let created = 0;
  let skipped = 0;
  for (const weekday of weekdays) {
    const slot = {
      weekday,
      startTime,
      endTime,
      validFrom: from,
      validUntil: to,
    };
    // Reuse an identical rule (e.g. the same form sent twice) instead of adding a copy.
    let rule = db.rules.find(
      (r) =>
        r.classGroupId === group.id &&
        r.weekday === weekday &&
        r.startTime === startTime &&
        r.endTime === endTime &&
        r.validFrom === from &&
        r.validUntil === to,
    );
    if (!rule) {
      rule = {
        id: newId("rul"),
        classGroupId: group.id,
        ...slot,
        instructorId,
      };
      db.rules.push(rule);
    }
    for (const occurrence of expandWeeklySlot(rule, from, to)) {
      const clash = db.sessions.some(
        (s) =>
          s.classGroupId === group.id &&
          s.startsAt < occurrence.endsAt &&
          s.endsAt > occurrence.startsAt,
      );
      if (clash) {
        skipped++;
        continue;
      }
      db.sessions.push({
        id: newId("ses"),
        classGroupId: group.id,
        recurrenceRuleId: rule.id,
        occurrenceDate: occurrence.occurrenceDate,
        startsAt: occurrence.startsAt,
        endsAt: occurrence.endsAt,
        instructorId,
        status: "SCHEDULED",
        note: null,
      });
      created++;
    }
  }
  audit(db, viewer, "session.bulkAdd", "ClassGroup", group.id, {
    weekdays,
    startTime,
    endTime,
    from,
    to,
    instructorId,
    created,
    skipped,
  });
  return { created, skipped };
});

/**
 * Deletes or cancels every session on the chosen weekdays from `from` to `to` (no `to`
 * = every later session), for one class group or all of them, optionally only between
 * startTime and endTime. With endSchedule those dates are also taken out of the weekly
 * times on those weekdays (and times), so "Create sessions"
 * doesn't bring the sessions back. With dryRun nothing changes; only the counts return.
 */
route(
  "POST",
  "/admin/sessions/bulk-remove",
  ["ADMIN"],
  ({ db, viewer, body }) => {
    const { from, mode } = body;
    const to = body.to || null;
    const classGroupId = body.classGroupId || null;
    const endSchedule = Boolean(body.endSchedule);
    const weekdays = new Set((body.weekdays ?? []).map(Number));
    if (weekdays.size === 0) throw fieldError("weekdays", "weekdayRequired");
    if (mode !== "delete" && mode !== "cancel") {
      throw fieldError("mode", "required");
    }
    if (classGroupId && !byId(db.groups, classGroupId)) {
      throw fieldError("classGroupId", "invalid");
    }
    if (to !== null && to < from) throw fieldError("to", "dateRange");
    // Optional times ("HH:mm", Helsinki): only sessions and weekly times that start at
    // or after startTime and end by endTime.
    const startTime = body.startTime || null;
    const endTime = body.endTime || null;
    for (const [field, value] of [
      ["startTime", startTime],
      ["endTime", endTime],
    ]) {
      if (value !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
        throw fieldError(field, "time");
      }
    }
    if (startTime && endTime && !(endTime > startTime)) {
      throw fieldError("endTime", "endAfterStart");
    }
    const inTimes = (starts, ends) =>
      (!startTime || starts >= startTime) && (!endTime || ends <= endTime);

    const start = clubTimeToUtc(from, "00:00").toISOString();
    const end = to && clubTimeToUtc(addDays(to, 1), "00:00").toISOString();
    const inGroup = (row) => !classGroupId || row.classGroupId === classGroupId;
    const sessions = db.sessions.filter(
      (s) =>
        inGroup(s) &&
        s.startsAt >= start &&
        (!end || s.startsAt < end) &&
        weekdays.has(sessionWeekday(s)) &&
        inTimes(utcToClubTime(s.startsAt).time, utcToClubTime(s.endsAt).time) &&
        // Cancelling only changes sessions that aren't cancelled already.
        (mode === "delete" || s.status === "SCHEDULED"),
    );
    const rules = endSchedule
      ? db.rules.filter(
          (r) =>
            inGroup(r) &&
            weekdays.has(r.weekday) &&
            inTimes(r.startTime, r.endTime) &&
            ruleOverlaps(r, from, to),
        )
      : [];
    const counts = { sessions: sessions.length, rules: rules.length };
    if (body.dryRun) return counts;

    if (mode === "delete") {
      const ids = new Set(sessions.map((s) => s.id));
      db.sessions = db.sessions.filter((s) => !ids.has(s.id));
    } else {
      for (const session of sessions) session.status = "CANCELLED";
    }
    for (const rule of rules) cutRule(db, rule, from, to);

    audit(
      db,
      viewer,
      "session.bulkRemove",
      classGroupId ? "ClassGroup" : "ClassSession",
      classGroupId,
      {
        weekdays: [...weekdays],
        startTime,
        endTime,
        from,
        to,
        mode,
        endSchedule,
        ...counts,
      },
    );
    return counts;
  },
);

// ======================================================================
// Export and audit log
// ======================================================================

const CONTENT_TYPES = {
  csv: "text/csv; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  json: "application/json; charset=utf-8",
};

const PERSON_COLUMNS = [
  "id",
  "firstName",
  "lastName",
  "email",
  "phone",
  "status",
  "dateOfBirth",
  "emergencyContact",
  "createdAt",
  "approvedAt",
];

function exportTable(db, { dataset, from, to }) {
  const groupNames = (rows) =>
    rows
      .map((r) => byId(db.groups, r.classGroupId)?.name)
      .filter(Boolean)
      .join("; ");

  if (
    dataset === "members" ||
    dataset === "instructors" ||
    dataset === "admins"
  ) {
    const role = {
      members: "MEMBER",
      instructors: "INSTRUCTOR",
      admins: "ADMIN",
    }[dataset];
    const columns = [...PERSON_COLUMNS];
    if (role !== "ADMIN") columns.push("enrolledGroups");
    if (role === "INSTRUCTOR") columns.push("teachesGroups");
    return {
      itemName: dataset.slice(0, -1),
      columns,
      rows: db.users
        .filter((u) => u.role === role)
        .sort(byName)
        .map((u) => ({
          ...Object.fromEntries(PERSON_COLUMNS.map((c) => [c, u[c] ?? null])),
          enrolledGroups: groupNames(enrollmentsOf(db, u.id)),
          teachesGroups: groupNames(groupsTaughtBy(db, u.id)),
        })),
    };
  }

  if (dataset === "classGroups") {
    return {
      itemName: "classGroup",
      columns: [
        "id",
        "name",
        "discipline",
        "level",
        "location",
        "isActive",
        "instructors",
        "weeklySchedule",
        "enrolledCount",
        "description",
      ],
      rows: [...db.groups]
        .sort((a, b) => compareText(a.name, b.name))
        .map((g) => ({
          id: g.id,
          name: g.name,
          discipline: byId(db.disciplines, g.disciplineId)?.name ?? null,
          level: byId(db.levels, g.levelId)?.name ?? null,
          location: g.location,
          isActive: g.isActive,
          instructors: instructorsOf(db, g.id).map(fullName).join("; "),
          weeklySchedule: rulesOf(db, g.id)
            .map(
              (r) => `${WEEKDAYS_SHORT[r.weekday]} ${r.startTime}–${r.endTime}`,
            )
            .join("; "),
          enrolledCount: participantCount(db, g.id),
          description: g.description,
        })),
    };
  }

  if (dataset === "enrollments") {
    return {
      itemName: "enrollment",
      columns: [
        "id",
        "memberId",
        "memberFirstName",
        "memberLastName",
        "memberEmail",
        "classGroupId",
        "classGroupName",
        "discipline",
        "level",
        "enrolledAt",
      ],
      rows: db.enrollments
        .map((e) => ({
          e,
          member: byId(db.users, e.memberId),
          group: byId(db.groups, e.classGroupId),
        }))
        .sort(
          (a, b) =>
            compareText(a.group.name, b.group.name) ||
            byName(a.member, b.member),
        )
        .map(({ e, member, group }) => ({
          id: e.id,
          memberId: member.id,
          memberFirstName: member.firstName,
          memberLastName: member.lastName,
          memberEmail: member.email,
          classGroupId: group.id,
          classGroupName: group.name,
          discipline: byId(db.disciplines, group.disciplineId)?.name ?? null,
          level: byId(db.levels, group.levelId)?.name ?? null,
          enrolledAt: e.enrolledAt,
        })),
    };
  }

  // Sessions between two Helsinki dates (inclusive). Defaults to the current month.
  const startDate = from || startOfMonth(todayInClubTime());
  const endDate = to || endOfMonth(startDate);
  const start = clubTimeToUtc(startDate, "00:00").toISOString();
  const end = clubTimeToUtc(addDays(endDate, 1), "00:00").toISOString();
  return {
    itemName: "session",
    columns: [
      "id",
      "classGroupId",
      "classGroupName",
      "discipline",
      "level",
      "date",
      "startTime",
      "endTime",
      "instructor",
      "location",
      "status",
      "note",
      "startsAtUtc",
      "endsAtUtc",
    ],
    rows: db.sessions
      .filter((s) => s.startsAt >= start && s.startsAt < end)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .map((s) => {
        const group = byId(db.groups, s.classGroupId);
        const instructor = personRef(db, s.instructorId);
        const local = utcToClubTime(s.startsAt);
        return {
          id: s.id,
          classGroupId: group.id,
          classGroupName: group.name,
          discipline: byId(db.disciplines, group.disciplineId)?.name ?? null,
          level: byId(db.levels, group.levelId)?.name ?? null,
          date: local.date,
          startTime: local.time,
          endTime: utcToClubTime(s.endsAt).time,
          instructor: instructor ? fullName(instructor) : null,
          location: group.location,
          status: s.status,
          note: s.note,
          startsAtUtc: s.startsAt,
          endsAtUtc: s.endsAt,
        };
      }),
  };
}

route("GET", "/admin/export", ["ADMIN"], ({ db, viewer, query }) => {
  if (!CONTENT_TYPES[query.format]) throw fail(400, "validation");
  const table = exportTable(db, query);
  const meta = {
    dataset: query.dataset,
    generatedAt: nowIso(),
    timeZone: CLUB_TIME_ZONE,
  };
  const body =
    query.format === "csv"
      ? toCsv(table)
      : query.format === "xml"
        ? toXml(table, meta)
        : toJson(table, meta);
  audit(db, viewer, "export.download", "Export", null, {
    ...query,
    rows: table.rows.length,
  });
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": CONTENT_TYPES[query.format],
      "Content-Disposition": `attachment; filename="ehms-${query.dataset}-${todayInClubTime()}.${query.format}"`,
    },
  });
});

route("GET", "/admin/audit-log", ["ADMIN"], ({ db, query }) => {
  const entries = [...db.auditLog]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((entry) => ({ ...entry, actor: personRef(db, entry.actorId) }));
  return paginate(entries, query.page, AUDIT_PAGE_SIZE);
});
