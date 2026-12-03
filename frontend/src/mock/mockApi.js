// FAKE BACKEND that runs inside the browser, so the frontend works before the real backend is ready.
//
// It answers the same routes, with the same data shapes, as the real API described in API.md.
// Data is saved in localStorage (this browser only).
//
// When the real backend is ready: set VITE_USE_MOCK=false in client/.env. Nothing else changes.
import { iso, todayISO } from '../lib/dates.js';
import { LEVELS, MAX_LEVEL } from '../lib/levels.js';
import { DISCIPLINES } from '../data/clubInfo.js';

// v2: levels went from 4 to 3. A new key makes old saved demo data (with level 4) start over.
const KEY = 'sportsclub-mock-db-v2';

// ---------- helpers ----------
function fail(code) {
  const err = new Error(code);
  err.code = code;
  throw err;
}
const nextId = (list) => list.reduce((max, x) => Math.max(max, x.id), 0) + 1;
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  const db = seed();
  save(db);
  return db;
}
function save(db) {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* ignore */ }
}
export function resetMockData() {
  save(seed());
}

// ---------- demo data ----------
function seed() {
  const users = [
    { id: 1, role: 'admin', name: 'Aino Virtanen', email: 'admin@sportsclub.fi', level: 1, maxLevel: null, status: 'active', createdAt: '2023-01-10T10:00:00Z' },
    { id: 2, role: 'instructor', name: 'Mikko Laine', email: 'mikko@sportsclub.fi', level: 3, maxLevel: 3, status: 'active', createdAt: '2023-02-01T10:00:00Z' },
    { id: 3, role: 'instructor', name: 'Sanna Korhonen', email: 'sanna@sportsclub.fi', level: 3, maxLevel: 3, status: 'active', createdAt: '2023-08-15T10:00:00Z' },
    { id: 4, role: 'instructor', name: 'Juho Nieminen', email: 'juho@sportsclub.fi', level: 3, maxLevel: 3, status: 'active', createdAt: '2024-01-09T10:00:00Z' },
    { id: 5, role: 'instructor', name: 'Elina Mäkelä', email: 'elina@sportsclub.fi', level: 2, maxLevel: 2, status: 'active', createdAt: '2025-03-03T10:00:00Z' },
  ];
  [
    ['Leo Hämäläinen', 'member', 2, 'active', '2024-09-02'], ['Emma Koskinen', 'emma', 1, 'active', '2026-08-20'],
    ['Oskari Heikkinen', 'oskari', 3, 'active', '2023-05-11'], ['Venla Järvinen', 'venla', 1, 'active', '2026-09-14'],
    ['Niklas Salo', 'niklas', 2, 'out', '2024-02-19'], ['Iida Lehtonen', 'iida', 3, 'active', '2022-10-01'],
    ['Matias Ahonen', 'matias', 1, 'active', '2026-10-05'], ['Sofia Rantanen', 'sofia', 2, 'active', '2025-01-27'],
    ['Eetu Laaksonen', 'eetu', 3, 'active', '2024-04-30'], ['Ronja Peltola', 'ronja', 1, 'active', '2026-07-08'],
    ['Aleksi Mattila', 'aleksi', 2, 'active', '2025-06-12'], ['Helmi Saarinen', 'helmi', 1, 'out', '2026-09-30'],
  ].forEach(([name, mail, level, status, joined]) => {
    users.push({ id: users.length + 1, role: 'member', name, email: `${mail}@sportsclub.fi`, level, maxLevel: null, status, createdAt: `${joined}T10:00:00Z` });
  });

  // Weekly longsword timetable. Key = weekday (0 = Sunday). [start, end, level, instructorId, capacity]
  const plan = {
    1: [['17:30', '19:00', 1, 2, 16], ['19:00', '20:30', 2, 5, 14]],
    2: [['18:00', '19:30', 3, 3, 12]],
    3: [['17:30', '19:00', 1, 5, 16], ['19:00', '20:30', 3, 2, 8]],
    4: [['18:00', '19:30', 2, 4, 14]],
    6: [['10:00', '11:30', 1, 3, 16], ['12:00', '14:00', 3, 4, 12]],
    0: [['11:00', '13:00', 3, 4, 8]],
  };

  let r = 11;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const sessions = [];
  for (let offset = -21; offset <= 42; offset++) {
    const day = new Date();
    day.setHours(12, 0, 0, 0);
    day.setDate(day.getDate() + offset);
    (plan[day.getDay()] || []).forEach(([start, end, level, instructorId, capacity]) => {
      const fill = offset < 0 ? 0.75 : Math.max(0.15, 0.7 - offset * 0.015);
      const chosen = users.filter((u) => u.role === 'member' && u.status === 'active' && u.level >= level && rnd() < fill).slice(0, capacity);
      sessions.push({
        id: sessions.length + 1, date: iso(day), start, end, level, capacity, instructorId,
        signups: chosen.map((u) => ({ userId: u.id, attended: offset < 0 && rnd() < 0.85, createdAt: daysAgo(30) })),
      });
    });
  }

  const levelRequests = [
    { id: 1, memberId: 7, instructorId: 2, fromLevel: 1, toLevel: 2, status: 'pending', createdAt: daysAgo(2), verifiedAt: null, decidedAt: null,
      note: 'I have trained Beginner longsword every Monday since August and can do all the basic cuts and guards.' },
    { id: 2, memberId: 13, instructorId: 4, fromLevel: 2, toLevel: 3, status: 'verified', createdAt: daysAgo(6), verifiedAt: daysAgo(1), decidedAt: null,
      note: 'Training Intermediate twice a week, comfortable with free sparring in full gear.' },
    { id: 3, memberId: 6, instructorId: 2, fromLevel: 1, toLevel: 2, status: 'approved', createdAt: daysAgo(400), verifiedAt: daysAgo(398), decidedAt: daysAgo(397), note: '' },
  ];

  const messages = [
    { id: 1, name: 'Pekka Aalto', email: 'pekka.aalto@example.com', topic: 'membership', createdAt: daysAgo(3),
      text: 'Do I need my own longsword and gear for the first Beginner training, or can I borrow from the club?' },
  ];

  return { users, sessions, levelRequests, messages };
}

// ---------- shapes (must match API.md) ----------
const publicUser = (u) => ({
  id: u.id, email: u.email, name: u.name, role: u.role, level: u.level, maxLevel: u.maxLevel ?? null, status: u.status, createdAt: u.createdAt,
});

function shapeSession(db, s) {
  const instructor = db.users.find((u) => u.id === s.instructorId);
  return {
    id: s.id, date: s.date, start: s.start, end: s.end, level: s.level, capacity: s.capacity,
    instructor: { id: s.instructorId, name: instructor ? instructor.name : '—' },
    signups: s.signups
      .map((x) => ({ userId: x.userId, name: db.users.find((u) => u.id === x.userId)?.name, attended: x.attended }))
      .filter((x) => x.name),
  };
}

function shapeRequest(db, r) {
  const member = db.users.find((u) => u.id === r.memberId);
  const instructor = db.users.find((u) => u.id === r.instructorId);
  const attendedCount = db.sessions.reduce((n, s) => n + s.signups.filter((x) => x.userId === r.memberId && x.attended).length, 0);
  return {
    ...r,
    member: { id: member?.id, name: member?.name, level: member?.level },
    instructor: { id: instructor?.id, name: instructor?.name },
    attendedCount,
  };
}

// ---------- the "server" ----------
// path like "/sessions/5/signup?x=1", email = who is logged in, autoCreate = make new member on first Firebase login
export async function mockApi(path, { method = 'GET', body = {} } = {}, email = null, autoCreate = false) {
  await new Promise((res) => setTimeout(res, 120)); // feels like a real network call
  const db = load();
  const [pathname, query = ''] = path.split('?');
  const q = Object.fromEntries(new URLSearchParams(query));
  const p = pathname.split('/').filter(Boolean); // "/sessions/5/signup" -> ["sessions", "5", "signup"]
  const result = handle(db, method, p, q, body || {}, email, autoCreate);
  save(db);
  return result === undefined ? null : JSON.parse(JSON.stringify(result));
}

function handle(db, method, p, q, body, email, autoCreate) {
  const route = `${method} /${p.map((x) => (/^\d+$/.test(x) ? ':id' : x)).join('/')}`;
  const id = Number(p.find((x) => /^\d+$/.test(x))); // the number in the path, e.g. 5 in /sessions/5/signup

  // ----- discipline photos (API.md: "Discipline photos") -----
  // p = ["disciplines", "rapier", "photos"] or ["admin", "disciplines", "rapier", "photos", "3"]
  db.disciplinePhotos ||= []; // older saved demo data has no photos yet
  const photoKey = p[0] === 'disciplines' ? p[1] : p[0] === 'admin' && p[1] === 'disciplines' ? p[2] : null;
  const isPhotoRoute = photoKey && p[p[0] === 'admin' ? 3 : 2] === 'photos';
  if (isPhotoRoute && !DISCIPLINES.includes(photoKey)) fail('not_found');
  const shapePhoto = (x) => ({ id: x.id, url: x.url, alt: x.alt, createdAt: x.createdAt });
  if (isPhotoRoute && method === 'GET' && p[0] === 'disciplines') {
    // Anyone, no login: the photos of one art, newest first
    return db.disciplinePhotos.filter((x) => x.discipline === photoKey)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(shapePhoto);
  }

  // ----- routes without login -----
  if (route === 'GET /dev/users') {
    return db.users.filter((u) => u.status === 'active').map((u) => ({ email: u.email, name: u.name, role: u.role }));
  }
  if (route === 'POST /dev/signup') {
    const name = String(body.name || '').trim();
    const mail = String(body.email || '').trim().toLowerCase();
    if (!name || !mail.includes('@')) fail('invalid_input');
    if (db.users.some((u) => u.email === mail)) fail('email_exists');
    const user = { id: nextId(db.users), role: 'member', name, email: mail, level: 1, maxLevel: null, status: 'active', createdAt: new Date().toISOString() };
    db.users.push(user);
    return publicUser(user);
  }
  if (route === 'POST /messages') {
    if (!body.name || !String(body.email).includes('@') || !body.text) fail('invalid_input');
    const msg = { id: nextId(db.messages), name: body.name, email: body.email, topic: body.topic || 'general', text: body.text, createdAt: new Date().toISOString() };
    db.messages.push(msg);
    return msg;
  }

  // ----- login check -----
  if (!email) fail('not_logged_in');
  let me = db.users.find((u) => u.email === email);
  if (!me && autoCreate) {
    me = { id: nextId(db.users), role: 'member', name: email.split('@')[0], email, level: 1, maxLevel: null, status: 'active', createdAt: new Date().toISOString() };
    db.users.push(me);
  }
  if (!me) fail('unknown_user');
  if (me.status === 'out') fail('account_out');
  const needRole = (...roles) => { if (!roles.includes(me.role)) fail('forbidden'); };

  // Admin only: add or remove a photo of one art. The real backend takes a file upload
  // (multipart/form-data, see API.md); this fake one takes JSON { url, alt } with a data: URL.
  if (isPhotoRoute && p[0] === 'admin') {
    needRole('admin');
    if (method === 'POST') {
      const url = String(body.url || '');
      if (!/^data:image\/(png|jpe?g|webp);base64,/.test(url) && !/^https?:\/\//.test(url)) fail('invalid_input');
      const photo = { id: nextId(db.disciplinePhotos), discipline: photoKey, url, alt: String(body.alt || '').slice(0, 200), createdAt: new Date().toISOString() };
      db.disciplinePhotos.push(photo);
      return shapePhoto(photo);
    }
    if (method === 'DELETE' && id) {
      const i = db.disciplinePhotos.findIndex((x) => x.id === id && x.discipline === photoKey);
      if (i < 0) fail('not_found');
      db.disciplinePhotos.splice(i, 1);
      return null;
    }
  }

  switch (route) {
    // ----- me -----
    case 'GET /me': return publicUser(me);
    case 'PATCH /me': {
      if (!String(body.name || '').trim()) fail('invalid_input');
      me.name = body.name.trim();
      return publicUser(me);
    }

    // ----- sessions -----
    case 'GET /sessions': {
      let list = db.sessions;
      if (q.from) list = list.filter((s) => s.date >= q.from);
      if (q.to) list = list.filter((s) => s.date <= q.to);
      if (q.mine === '1') {
        list = me.role === 'instructor' ? list.filter((s) => s.instructorId === me.id) : list.filter((s) => s.signups.some((x) => x.userId === me.id));
      }
      return [...list].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).map((s) => shapeSession(db, s));
    }
    case 'POST /sessions': {
      needRole('admin');
      const level = Number(body.level);
      const instructor = db.users.find((u) => u.id === Number(body.instructorId) && u.role === 'instructor');
      if (!body.date || !body.start || !body.end || !LEVELS.includes(level) || !instructor) fail('invalid_input');
      if ((instructor.maxLevel ?? 0) < level) fail('instructor_cant_teach');
      const s = { id: nextId(db.sessions), date: body.date, start: body.start, end: body.end, level, capacity: Number(body.capacity) || 12, instructorId: instructor.id, signups: [] };
      db.sessions.push(s);
      return shapeSession(db, s);
    }
    case 'DELETE /sessions/:id': {
      needRole('admin');
      db.sessions = db.sessions.filter((s) => s.id !== id);
      return undefined;
    }
    case 'POST /sessions/:id/signup': {
      needRole('member');
      const s = db.sessions.find((x) => x.id === id) || fail('not_found');
      if (s.date < todayISO()) fail('session_past');
      if (me.level < s.level) fail('level_too_low');
      if (s.signups.some((x) => x.userId === me.id)) fail('already_signed');
      if (s.signups.length >= s.capacity) fail('session_full');
      s.signups.push({ userId: me.id, attended: false, createdAt: new Date().toISOString() });
      return { ok: true };
    }
    case 'DELETE /sessions/:id/signup': {
      needRole('member');
      const s = db.sessions.find((x) => x.id === id);
      if (s) s.signups = s.signups.filter((x) => x.userId !== me.id);
      return undefined;
    }
    case 'PATCH /sessions/:id/attendance': {
      needRole('instructor', 'admin');
      const s = db.sessions.find((x) => x.id === id) || fail('not_found');
      if (me.role === 'instructor' && s.instructorId !== me.id) fail('forbidden');
      const signup = s.signups.find((x) => x.userId === Number(body.userId)) || fail('not_found');
      signup.attended = Boolean(body.attended);
      return { ok: true };
    }

    // ----- level-up flow -----
    case 'GET /level-requests': {
      const list = me.role === 'member' ? db.levelRequests.filter((r) => r.memberId === me.id)
        : me.role === 'instructor' ? db.levelRequests.filter((r) => r.instructorId === me.id)
          : db.levelRequests;
      return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => shapeRequest(db, r));
    }
    case 'POST /level-requests': {
      needRole('member');
      if (me.level >= MAX_LEVEL) fail('max_level');
      if (db.levelRequests.some((r) => r.memberId === me.id && ['pending', 'verified'].includes(r.status))) fail('open_request_exists');
      const instructor = db.users.find((u) => u.id === Number(body.instructorId) && u.role === 'instructor');
      if (!instructor || (instructor.maxLevel ?? 0) < me.level + 1) fail('instructor_cant_teach');
      const r = {
        id: nextId(db.levelRequests), memberId: me.id, instructorId: instructor.id, fromLevel: me.level, toLevel: me.level + 1,
        note: String(body.note || ''), status: 'pending', createdAt: new Date().toISOString(), verifiedAt: null, decidedAt: null,
      };
      db.levelRequests.push(r);
      return shapeRequest(db, r);
    }
    case 'DELETE /level-requests/:id': {
      needRole('member');
      db.levelRequests = db.levelRequests.filter((r) => !(r.id === id && r.memberId === me.id && r.status === 'pending'));
      return undefined;
    }
    case 'PATCH /level-requests/:id/verify':
    case 'PATCH /level-requests/:id/decline': {
      const r = db.levelRequests.find((x) => x.id === id) || fail('not_found');
      if (me.role !== 'instructor' || r.instructorId !== me.id) fail('forbidden');
      if (r.status !== 'pending') fail('invalid_input');
      if (p[2] === 'verify') { r.status = 'verified'; r.verifiedAt = new Date().toISOString(); } else { r.status = 'rejected'; r.decidedAt = new Date().toISOString(); }
      return shapeRequest(db, r);
    }
    case 'PATCH /level-requests/:id/approve':
    case 'PATCH /level-requests/:id/reject': {
      needRole('admin');
      const r = db.levelRequests.find((x) => x.id === id) || fail('not_found');
      if (r.status !== 'verified') fail('invalid_input');
      r.decidedAt = new Date().toISOString();
      if (p[2] === 'approve') {
        r.status = 'approved';
        const member = db.users.find((u) => u.id === r.memberId);
        if (member) member.level = r.toLevel;
      } else r.status = 'rejected';
      return shapeRequest(db, r);
    }

    // ----- general -----
    case 'GET /instructors':
      return db.users.filter((u) => u.role === 'instructor' && u.status === 'active').sort((a, b) => a.name.localeCompare(b.name)).map(publicUser);

    // ----- admin -----
    case 'GET /admin/users':
      needRole('admin');
      return db.users.filter((u) => !q.role || u.role === q.role).sort((a, b) => a.name.localeCompare(b.name)).map(publicUser);
    case 'PATCH /admin/users/:id': {
      needRole('admin');
      const u = db.users.find((x) => x.id === id) || fail('not_found');
      if (body.status !== undefined) { if (!['active', 'out'].includes(body.status)) fail('invalid_input'); u.status = body.status; }
      if (body.level !== undefined) { if (!LEVELS.includes(Number(body.level))) fail('invalid_input'); u.level = Number(body.level); }
      if (body.maxLevel !== undefined) { if (!LEVELS.includes(Number(body.maxLevel))) fail('invalid_input'); u.maxLevel = Number(body.maxLevel); }
      return publicUser(u);
    }
    case 'DELETE /admin/users/:id': {
      needRole('admin');
      if (id === me.id) fail('cant_remove_self');
      db.users = db.users.filter((u) => u.id !== id);
      db.sessions = db.sessions.filter((s) => s.instructorId !== id);
      db.sessions.forEach((s) => { s.signups = s.signups.filter((x) => x.userId !== id); });
      db.levelRequests = db.levelRequests.filter((r) => r.memberId !== id && r.instructorId !== id);
      return undefined;
    }
    case 'POST /admin/instructors': {
      needRole('admin');
      const name = String(body.name || '').trim();
      const mail = String(body.email || '').trim().toLowerCase();
      const maxLevel = Number(body.maxLevel);
      if (!name || !mail.includes('@') || !LEVELS.includes(maxLevel)) fail('invalid_input');
      let u = db.users.find((x) => x.email === mail);
      if (u) Object.assign(u, { name, role: 'instructor', maxLevel, status: 'active' });
      else {
        u = { id: nextId(db.users), role: 'instructor', name, email: mail, level: maxLevel, maxLevel, status: 'active', createdAt: new Date().toISOString() };
        db.users.push(u);
      }
      return publicUser(u);
    }
    case 'GET /admin/messages':
      needRole('admin');
      return [...db.messages].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case 'GET /admin/stats': {
      needRole('admin');
      const today = todayISO();
      const past = db.sessions.filter((s) => s.date < today).flatMap((s) => s.signups);
      return {
        activeMembers: db.users.filter((u) => u.role === 'member' && u.status === 'active').length,
        outMembers: db.users.filter((u) => u.role === 'member' && u.status === 'out').length,
        instructors: db.users.filter((u) => u.role === 'instructor').length,
        pendingLevelUps: db.levelRequests.filter((r) => r.status === 'verified').length,
        byLevel: LEVELS.map((level) => {
          const list = db.sessions.filter((s) => s.level === level);
          return { level, sessions: list.length, signups: list.reduce((n, s) => n + s.signups.length, 0) };
        }),
        attendance: { pastSignups: past.length, attended: past.filter((x) => x.attended).length },
      };
    }
    case 'GET /admin/export/signups.csv': {
      needRole('admin');
      const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [['date', 'start', 'end', 'level', 'instructor', 'member', 'member_email', 'attended'].join(',')];
      [...db.sessions].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).forEach((s) => {
        const ins = db.users.find((u) => u.id === s.instructorId);
        s.signups.forEach((x) => {
          const u = db.users.find((y) => y.id === x.userId);
          if (u) lines.push([s.date, s.start, s.end, s.level, ins?.name, u.name, u.email, x.attended ? 'yes' : 'no'].map(cell).join(','));
        });
      });
      return lines.join('\n');
    }
    default:
      return fail('not_found');
  }
}
