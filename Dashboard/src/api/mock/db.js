import { createSeedData } from "./seed";

/**
 * The mock API's "database": plain arrays of records, kept in localStorage so changes
 * survive a page reload. To start over with fresh demo data, delete the "ehms.mockDb.v1"
 * entry in the browser's localStorage (see .env.example).
 *
 * Tables (field names match API.md):
 *   users, disciplines, levels, interests, groups, groupInstructors, enrollments,
 *   rules (weekly schedule), sessions, auditLog, authTokens, passwordTokens
 */

const STORAGE_KEY = "ehms.mockDb.v1";

let db = null;

function load() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? renameOldLevels(JSON.parse(saved)) : null;
  } catch {
    return null;
  }
}

// The club has three levels: Beginner, Intermediate and Advanced. Demo data saved before
// that still has the old names; rename them so a reset isn't needed.
const OLD_LEVEL_NAMES = {
  "Beginner course": "Beginner",
  Regular: "Intermediate",
};
const OLD_GROUP_NAMES = { "Longsword Regular": "Longsword Intermediate" };

function renameOldLevels(saved) {
  for (const level of saved.levels ?? []) {
    level.name = OLD_LEVEL_NAMES[level.name] ?? level.name;
  }
  for (const group of saved.groups ?? []) {
    group.name = OLD_GROUP_NAMES[group.name] ?? group.name;
  }
  return saved;
}

export function getDb() {
  db ??= load() ?? createSeedData();
  return db;
}

/** Throws away every change and starts again with fresh demo data. */
export function resetDb() {
  db = createSeedData();
  saveDb();
}

export function saveDb() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Storage full or blocked: the data still lives in memory until the page reloads.
  }
}

export function newId(prefix) {
  const random =
    globalThis.crypto?.randomUUID?.().replaceAll("-", "") ??
    Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `${prefix}_${random.slice(0, 12)}`;
}

export function nowIso() {
  return new Date().toISOString();
}
