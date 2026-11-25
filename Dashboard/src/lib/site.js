/**
 * The club's public website (the frontend/ app). The login pop-up's "Back to home" goes
 * there. Set VITE_SITE_URL in .env when the website runs somewhere else.
 *
 * The website links the other way with VITE_DASHBOARD_URL (frontend/src/lib/authLinks.js).
 */
export const SITE_URL = (
  import.meta.env.VITE_SITE_URL || "http://localhost:5173"
).replace(/\/+$/, "");
