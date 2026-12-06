import { request, USE_MOCK } from "./client";

/**
 * Every backend call the app makes, grouped like the sections of API.md.
 * Request bodies are the values already validated by the Zod schemas in src/schemas.
 */

// ---- Auth ----

export const authApi = {
  /** → { token, user } */
  login: ({ email, password }) =>
    request("POST", "/auth/login", { body: { email, password } }),
  logout: () => request("POST", "/auth/logout"),
  /** → the logged-in user: { id, firstName, lastName, email, role } */
  me: () => request("GET", "/auth/me"),
  /** → { id } */
  signUp: (values) =>
    request("POST", "/auth/signup", {
      body: {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone,
        password: values.password,
        disciplineIds: values.disciplineIds,
        gdprConsent: true,
      },
    }),
  forgotPassword: ({ email }) =>
    request("POST", "/auth/forgot-password", { body: { email } }),
  resetPassword: ({ token, password }) =>
    request("POST", "/auth/reset-password", { body: { token, password } }),
};

// ---- Disciplines and levels ----

export const catalogApi = {
  /** Public (used by the sign-up form). → [{ id, name, description, classGroupCount }] */
  listDisciplines: () => request("GET", "/disciplines"),
  listPublicDisciplines: () =>
    request("GET", USE_MOCK ? "/disciplines" : "/public/disciplines"),
  /** → [{ id, name, sortOrder, classGroupCount }] */
  listLevels: () => request("GET", "/levels"),
  createDiscipline: (values) =>
    request("POST", "/admin/disciplines", { body: values }),
  updateDiscipline: (id, values) =>
    request("PATCH", `/admin/disciplines/${id}`, { body: values }),
  deleteDiscipline: (id) => request("DELETE", `/admin/disciplines/${id}`),
  createLevel: (values) => request("POST", "/admin/levels", { body: values }),
  updateLevel: (id, values) =>
    request("PATCH", `/admin/levels/${id}`, { body: values }),
  deleteLevel: (id) => request("DELETE", `/admin/levels/${id}`),
};

// ---- Calendar ----

export const calendarApi = {
  /** query: { start, end, disciplineId?, levelId?, instructorId? } → CalendarEvent[] */
  listEvents: (query) => request("GET", "/calendar/events", { query }),
};

// ---- Own profile ----

export const profileApi = {
  get: () => request("GET", "/profile"),

  updateContact: ({ phone, emergencyContact }) =>
    request("PATCH", "/profile/contact", { body: { phone, emergencyContact } }),

  updateInstructorProfile: (values) =>
    request("PATCH", "/profile/instructor", { body: values }),

  getAvatar: async () => {
    const response = await request("GET", "/profile/avatar", {
      raw: true,
    });
    return response.blob();
  },

  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append("avatar", file);

    return request("POST", "/profile/avatar", {
      body: formData,
    });
  },

  deleteAvatar: () =>
    request("DELETE", "/profile/avatar"),

  changePassword: ({ currentPassword, newPassword }) =>
    request("POST", "/profile/password", {
      body: { currentPassword, newPassword },
    }),
};

// ---- Class discovery and enrollment applications ----

export const enrollmentApi = {
  /** Discover public classes and the current user's enrollment status. */
  listAvailableGroups: (query = {}) =>
    request("GET", "/member/available-groups", { query }),

  /** Retrieve the current user's application history. */
  listOwnRequests: (query = {}) =>
    request("GET", "/member/enrollment-requests", { query }),

  /** Request membership in an eligible class. */
  requestToJoin: (groupId) =>
    request("POST", `/member/groups/${groupId}/request`),

  /** Withdraw the current user's pending application. */
  withdrawRequest: (requestId) =>
    request("POST", `/member/enrollment-requests/${requestId}/withdraw`),

  /** Pending applications for the instructor's assigned classes. */
  listTeachingRequests: (query = {}) =>
    request("GET", "/teaching/enrollment-requests", { query }),

  /** Approve or reject a pending application. */
  reviewRequest: (requestId, decision, rejectionReason = null) =>
    request("POST", `/teaching/enrollment-requests/${requestId}/review`, {
      body: {
        decision,
        rejectionReason,
      },
    }),
};


// ---- Teaching (instructors) ----

export const teachingApi = {
  /** → { groups, upcoming } */
  overview: () => request("GET", "/teaching"),

  /** → { id, name, discipline, level, participants } */
  participants: (groupId) => request("GET", `/teaching/groups/${groupId}`),

  /** Completed sessions → { items, page, pageSize, total, totalPages } */
  attendanceSessions: (groupId, query = {}) =>
    request("GET", `/teaching/groups/${groupId}/attendance-sessions`, {
      query,
    }),

  /** → { session, participants, totals } */
  getAttendance: (sessionId) =>
    request("GET", `/teaching/sessions/${sessionId}/attendance`),

  /** entries: [{ enrollmentId, status }] */
  saveAttendance: (sessionId, entries) =>
    request("POST", `/teaching/sessions/${sessionId}/attendance`, {
      body: { entries },
    }),
};

// ---- People (admins) ----

export const peopleApi = {
  getInstructorAvatar: async (id) => {
    const response = await request(
        "GET",
        `/admin/people/${id}/avatar`,
        { raw: true }
    );

    return response.blob();
},
  /** query: { q?, role?, status?, disciplineId?, page? } → { items, total, page, pageCount } */
  list: (query) => request("GET", "/admin/people", { query }),
  /** → { count } */
  pendingCount: () => request("GET", "/admin/people/pending-count"),
  get: (id) => request("GET", `/admin/people/${id}`),
    setPublicProfileApproval: (id, approved) =>
    request("PATCH", `/admin/people/${id}/public-profile`, {
      body: { approved },
    }),
  /** → { id } */
  create: (values) => request("POST", "/admin/people", { body: values }),
  update: (id, values) =>
    request("PATCH", `/admin/people/${id}`, { body: values }),
  changeRole: (id, role) =>
    request("PATCH", `/admin/people/${id}/role`, { body: { role } }),
  approve: (id) => request("POST", `/admin/people/${id}/approve`),
  pause: (id) => request("POST", `/admin/people/${id}/pause`),
  reactivate: (id) => request("POST", `/admin/people/${id}/reactivate`),
  remove: (id) => request("POST", `/admin/people/${id}/remove`),
  anonymize: (id) => request("POST", `/admin/people/${id}/anonymize`),
  sendPasswordLink: (id) =>
    request("POST", `/admin/people/${id}/password-link`),
  /** Active instructors, for dropdowns. → [{ id, firstName, lastName }] */
  listInstructors: () => request("GET", "/admin/instructors"),
};

// ---- Class groups (admins) ----

export const groupsApi = {
  list: () => request("GET", "/admin/groups"),
  get: (id) => request("GET", `/admin/groups/${id}`),
  /** → { id } */
  create: (values) => request("POST", "/admin/groups", { body: values }),
  update: (id, values) =>
    request("PATCH", `/admin/groups/${id}`, { body: values }),
  remove: (id) => request("DELETE", `/admin/groups/${id}`),
  addInstructor: (id, instructorId) =>
    request("POST", `/admin/groups/${id}/instructors`, {
      body: { instructorId },
    }),
  removeInstructor: (id, instructorId) =>
    request("DELETE", `/admin/groups/${id}/instructors/${instructorId}`),
  /** People who can still be added. → [{ id, firstName, lastName, role }] */
  listEnrollable: (id) => request("GET", `/admin/groups/${id}/enrollable`),
  /** → { count } */
  enroll: (id, memberIds) =>
    request("POST", `/admin/groups/${id}/enrollments`, { body: { memberIds } }),
  /** → { count } */
  unenroll: (id, memberIds) =>
    request("POST", `/admin/groups/${id}/enrollments/remove`, {
      body: { memberIds },
    }),
  addSchedule: (id, values) =>
    request("POST", `/admin/groups/${id}/schedule`, {
      body: { ...values, weekdays: values.weekdays.map(Number) },
    }),
  removeSchedule: (id, ruleId) =>
    request("DELETE", `/admin/groups/${id}/schedule/${ruleId}`),
  /** → { created, skipped } */
  generateSessions: (id, { from, to }) =>
    request("POST", `/admin/groups/${id}/sessions/generate`, {
      body: { from, to },
    }),
};

// ---- Sessions (admins) ----

export const sessionsApi = {
  /** query: { from?, to?, groupId?, status?, page? } → { items, from, to, total, page, pageCount } */
  list: (query) => request("GET", "/admin/sessions", { query }),
  get: (id) => request("GET", `/admin/sessions/${id}`),
  update: (id, values) =>
    request("PATCH", `/admin/sessions/${id}`, { body: values }),
  cancel: (id) => request("POST", `/admin/sessions/${id}/cancel`),
  restore: (id) => request("POST", `/admin/sessions/${id}/restore`),
  /** Weekly times + sessions on the chosen weekdays for one group. → { created, skipped } */
  bulkAdd: (values) =>
    request("POST", "/admin/sessions/bulk-add", {
      body: { ...values, weekdays: values.weekdays.map(Number) },
    }),
  /** Delete or cancel every session on the chosen weekdays. dryRun only counts. → { sessions, rules } */
  bulkRemove: (values, { dryRun = false } = {}) =>
    request("POST", "/admin/sessions/bulk-remove", {
      body: { ...values, weekdays: values.weekdays.map(Number), dryRun },
    }),
};

// ---- Export and audit log (admins) ----

export const exportApi = {
  /** query: { dataset, format, from?, to? } → { blob, fileName } */
  async download(query) {
    const response = await request("GET", "/admin/export", {
      query,
      raw: true,
    });
    const disposition = response.headers.get("Content-Disposition") ?? "";
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    return {
      blob: await response.blob(),
      fileName: match?.[1] ?? `ehms-${query.dataset}.${query.format}`,
    };
  },
};

export const auditApi = {
  /** → { items, page, pageCount } */
  list: (page) => request("GET", "/admin/audit-log", { query: { page } }),
};

export const messagesApi = {
  /** → { messages, pagination } */
  list: (query) => request("GET", "/admin/messages", { query }),
  /** → { unreadCount } */
  unreadCount: () => request("GET", "/admin/messages/unread-count"),
  /** → { message } */
  get: (id) => request("GET", `/admin/messages/${id}`),
  markRead: (id) => request("PATCH", `/admin/messages/${id}/read`),
  resolve: (id) => request("PATCH", `/admin/messages/${id}/resolve`),
  reopen: (id) => request("PATCH", `/admin/messages/${id}/reopen`),
};

// ---- Personal notifications ----

function notificationRequest(
  method,
  path,
  { query, signal, expectedUserId } = {},
) {
  if (USE_MOCK) {
    throw new Error(
      "Notifications require the real backend",
    );
  }

  if (!expectedUserId) {
    throw new Error(
      "Notification requests require an authenticated user ID",
    );
  }

  return request(method, path, {
    query,
    signal,
    expectedUserId,
    suppressUnauthorizedLogout: true,
  });
}

export const notificationsApi = {
  /** query: { page?, limit?, status? } -> { notifications, pagination } */
  list: (query = {}, options = {}) =>
    notificationRequest("GET", "/notifications", {
      ...options,
      query,
    }),

  /** -> { unreadCount } */
  unreadCount: (options) =>
    notificationRequest(
      "GET", "/notifications/unread-count", options,
    ),

  /** -> { notification: { id, read_at } } */
  markRead: (id, options) =>
    notificationRequest(
      "PATCH", `/notifications/${id}/read`, options,
    ),

  /** -> { notification: { id, read_at } } */
  markUnread: (id, options) =>
    notificationRequest(
      "PATCH", `/notifications/${id}/unread`, options,
    ),

  /** -> { updatedCount } */
  markAllRead: (options) =>
    notificationRequest(
      "PATCH", "/notifications/read-all", options,
    ),
};
