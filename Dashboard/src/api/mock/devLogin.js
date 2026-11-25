import { getDb, resetDb } from "./db";
import { DEMO_PASSWORD } from "./seed";

/**
 * For the "Development login" box on the login page (mock API only): log in as a demo
 * person with one click, or start again with fresh demo data. A real backend has none
 * of this, so the login page only loads this file when VITE_USE_MOCK is on.
 */

export { DEMO_PASSWORD };

const ROLE_ORDER = { ADMIN: 0, INSTRUCTOR: 1, MEMBER: 2 };

/** Everyone who can log in, admins first, then instructors, then members. */
export function listDemoPeople() {
  return getDb()
    .users.filter((u) => u.status === "ACTIVE")
    .sort(
      (a, b) =>
        ROLE_ORDER[a.role] - ROLE_ORDER[b.role] ||
        a.lastName.localeCompare(b.lastName, "fi"),
    )
    .map(({ id, firstName, lastName, email, role }) => ({
      id,
      name: `${firstName} ${lastName}`,
      email,
      role,
    }));
}

export function resetDemoData() {
  resetDb();
}
