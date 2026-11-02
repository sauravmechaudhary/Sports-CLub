// Facts about the club shown on the public pages (Home, About us, Contact us).
// Change them here. All the sentences around them are in src/locales/en.json and fi.json under "public".
// Later the backend can send the schedule and instructors instead of this file.

export const CLUB = {
  founded: 2022,
  street: 'Kenttätie 4',
  city: '00510 Helsinki',
  email: 'info@sportsclub.fi',
  phone: '+358 40 123 4567',
};

// Weekly timetable. day: 1 = Monday ... 6 = Saturday, 0 = Sunday. level: 1 Beginner ... 4 Master
export const WEEKLY_SCHEDULE = [
  { day: 1, start: '17:30', end: '19:00', level: 1, instructor: 'Mikko Laine' },
  { day: 1, start: '19:00', end: '20:30', level: 2, instructor: 'Elina Mäkelä' },
  { day: 2, start: '18:00', end: '19:30', level: 3, instructor: 'Sanna Korhonen' },
  { day: 3, start: '17:30', end: '19:00', level: 1, instructor: 'Elina Mäkelä' },
  { day: 3, start: '19:00', end: '20:30', level: 4, instructor: 'Mikko Laine' },
  { day: 6, start: '10:00', end: '11:30', level: 1, instructor: 'Sanna Korhonen' },
];

// maxLevel = highest level the instructor teaches// What the club teaches. The names shown on the site are in the language files under "public.disciplines".
export const DISCIPLINES = ['longsword', 'sidesword', 'rapier', 'saber', 'messer', 'gekiken', 'wrestling'];

// maxLevel = highest level the instructor teaches
export const INSTRUCTORS = [
  { name: 'Mikko Laine', maxLevel: 4 },
  { name: 'Juho Nieminen', maxLevel: 4 },
  { name: 'Sanna Korhonen', maxLevel: 3 },
  { name: 'Elina Mäkelä', maxLevel: 2 },
];

export const initials = (name) => name.split(' ').map((part) => part[0]).join('');

// Next session of the given level, counted from now. Returns { ...session, date } or null.
export function nextSession(level) {
  const now = new Date();
  for (let add = 0; add < 8; add++) {
    const date = new Date(now);
    date.setDate(now.getDate() + add);
    const found = WEEKLY_SCHEDULE
      .filter((s) => s.day === date.getDay() && s.level === level)
      .find((s) => add > 0 || s.start > `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    if (found) return { ...found, date };
  }
  return null;
}
