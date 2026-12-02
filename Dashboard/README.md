# Sports Club Dashboard

Member portal for **Espoon Historiallisen Miekkailun Seura ry (EHMS)**, a historical European
martial arts club in Helsinki. This folder is the frontend only: a React single-page app that
talks to a REST API.

- People sign up and an admin approves them.
- Admins manage members, instructors, admins, disciplines, levels, class groups and sessions.
  From the calendar they can add or remove the sessions of whole weekdays at once
  (e.g. "remove all Monday sessions").
- Members and instructors see a personal calendar with only their own classes.
- Admins export data as CSV, XML or JSON.

It works without a backend: a built-in **mock API** (on by default) keeps demo data in the
browser. The API a real backend has to provide is described in [API.md](API.md).

## Tech stack

| Area       | Choice                                                 |
| ---------- | ------------------------------------------------------ |
| Build      | Vite                                                   |
| UI         | React 19 (JavaScript / JSX), React Router              |
| Styling    | Tailwind CSS 3, mobile-first                           |
| Validation | Zod (form checks in the browser)                       |
| Calendar   | FullCalendar 7                                         |
| Text       | use-intl, English and Finnish (`src/i18n/*.json`)      |
| Time zones | temporal-polyfill (times are shown in Europe/Helsinki) |
| Icons      | lucide-react                                           |

## Getting started

Requires **Node.js 20.19+ or 22.12+**.

```bash
npm install
npm run dev          # http://localhost:5174
```

### Together with the public website

The club's public website is the `frontend/` app next to this folder. Its "Log in" and
"Join the club" buttons show this app's login box in a pop-up over the website (this app
in an `<iframe>`; see [`src/lib/embed.js`](src/lib/embed.js) and
`frontend/src/components/public/LoginPopup.jsx`). After logging in, the whole window
moves here. "Back to home", Esc or a click outside the box close the pop-up. To try it,
run both:

```bash
cd frontend  && npm run dev   # website   http://localhost:5173
cd Dashboard && npm run dev   # dashboard http://localhost:5174
```

The addresses are set with `VITE_SITE_URL` here (see [`.env.example`](.env.example)) and
`VITE_DASHBOARD_URL` in `frontend/` (see `frontend/src/lib/authLinks.js`). The website
passes its language along (`/login?lang=fi`), so the Dashboard opens in the same language.

When putting both online:

- Host them on the same site, e.g. `club.fi` and `dashboard.club.fi`. On two unrelated
  domains, browsers keep the login made in the pop-up apart from the Dashboard's own page,
  so people would have to log in twice.
- Let the website show the Dashboard in a frame: send no `X-Frame-Options` header, and
  `Content-Security-Policy: frame-ancestors <website address>` so no other site can.

### Login accounts (mock API)

In demo mode the login page has a **Development login** box: click a person to log in as
them, or reset the demo data. All demo accounts (admin, instructors, members, and the
pending and paused accounts for trying the login errors) and the shared password are also
listed in [`.env.example`](.env.example), together with how to reset the demo data. The mock doesn't send email: password links and
other "emails" are printed in the browser console.

## Connecting a backend

1. Copy `.env.example` to `.env`.
2. Set `VITE_USE_MOCK=false` and `VITE_API_URL` to the API's base URL, e.g.
   `http://localhost:8080/api`.
3. Restart `npm run dev` (Vite reads `.env` only at start-up).

The backend must implement [API.md](API.md), allow this app's origin (CORS) and check every
permission itself. The frontend only hides what a role can't use.

## Scripts

| Command           | What it does                         |
| ----------------- | ------------------------------------ |
| `npm run dev`     | Start the dev server with hot reload |
| `npm run build`   | Production build into `dist/`        |
| `npm run preview` | Serve the production build locally   |

When hosting `dist/`, send every unknown path to `index.html` (single-page app fallback), so
links like `/admin/people/123` work when opened directly.

## Project structure

```
public/                 Icons and the web app manifest ("install to home screen")
src/
  main.jsx              Entry point: providers + router
  App.jsx               All routes and who may open them
  index.css             Tailwind and calendar styles
  api/
    client.js           fetch wrapper: token, JSON, ApiError, mock switch
    endpoints.js        One function per API endpoint (mirrors API.md)
    errors.js           API error codes → messages shown in forms
    mock/               In-browser mock API with demo data (VITE_USE_MOCK=true)
  context/AuthContext.jsx  Who is logged in; login() and logout()
  components/
    ui/                 Buttons, cards, badges, page header, loading and error states
    form/               <Form> (Zod check → API call → messages), fields, ActionButton
    layout/             Public layout and the app shell (sidebar / bottom navigation)
    RequireAuth.jsx     Sends visitors to /login, shows "No access" for wrong roles
  hooks/                useApi (load page data), usePageTitle
  i18n/                 en.json + fi.json (all UI text), date formats, IntlProvider
  lib/                  Helpers: time zones, names, form data, validation messages
  schemas/              Zod schemas for every form
  pages/
    auth/               Login, sign-up, password reset, privacy notice
    calendar/           Personal calendar for every role
    profile/            Own details, contact info, password
    teaching/           Instructor's groups and participant lists
    admin/              People, groups, sessions, disciplines, levels, export, audit log
```

## How things work

- **Pages** load their data with `useApi(() => someApi.get(id), [id])` and show a loading
  placeholder, "No access" (403), "Page not found" (404) or a retry button until it's there.
- **Forms** use `<Form action={…} schema={…}>`: the Zod schema checks the input in the browser,
  then `action(values)` calls the API. Returning a string shows it as a success message; API
  errors appear at the top and under the matching fields.
- **Login** stores the API token in localStorage and sends it as `Authorization: Bearer …`.
  A `401` from any request logs the user out and shows the login page.
- **Times** are always shown in Helsinki time, whatever the device's time zone.
- **Languages**: the UI is in English and Finnish. All text is in `src/i18n/en.json` and
  `src/i18n/fi.json` (same keys). The EN | FI switch is on the login pages and in the menu;
  the choice is saved on the device, and the first visit follows the browser's language.
  To add another language, add `<code>.json` and list it in `LOCALES` in
  `src/i18n/IntlProvider.jsx`. Data such as group and discipline names isn't translated.

## Known limitations

- The mock API is for development and demos only: it runs in the browser and stores
  passwords in plain text.
- The privacy notice (`/privacy`) contains placeholder text the club must replace.
- There is no dark mode and no offline support.
- The mock API's "emails" (printed in the browser console) are in English only.
