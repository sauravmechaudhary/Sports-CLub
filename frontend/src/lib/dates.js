// Date helpers. Dates are stored as "YYYY-MM-DD" strings.
const pad = (n) => String(n).padStart(2, '0');

export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => iso(new Date());

export function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T12:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
}

export const locale = (lang) => (lang === 'fi' ? 'fi-FI' : 'en-GB');

export function formatDate(dateStr, lang, options = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Date(`${dateStr}T12:00`).toLocaleDateString(locale(lang), options);
}

export const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
