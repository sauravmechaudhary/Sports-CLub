# Sports Club - Public Website

The public website presents the club, martial arts,
training information, instructors and contact details.
It supports English and Finnish.

## Architecture

| Application | Directory | Local address |
|---|---|---|
| Public website | frontend/ | http://localhost:5173 |
| Dashboard | Dashboard/ | http://localhost:5174 |
| Express backend | backend/ | http://localhost:5000 |

The backend integrates with Supabase for authentication,
database access and storage.

Member, instructor and administrator functionality
belongs to the separate Dashboard application.

## Technology

- React 18
- Vite 6
- React Router 7
- Tailwind CSS 3
- PostCSS
- i18next and react-i18next

Exact versions are recorded in package.json and
package-lock.json.

## Local development

Use Node.js 24 LTS for consistency with the tested
development environment.

Configure and start the backend and Dashboard using
their respective environment settings and package scripts.

From the frontend directory, run:

    npm ci
    cp -n .env.example .env
    npm run dev -- --host localhost --port 5173 --strictPort

Open http://localhost:5173 in a browser.

Keep all three applications running when testing
the complete integration.

## Environment configuration

VITE_DASHBOARD_URL defaults to http://localhost:5174.

Restart Vite after changing environment configuration.

Never place server secrets, database credentials or
passwords in VITE_ variables.

## Authentication

The Log in and Join the club buttons open the
Dashboard authentication interface in a popup.

Successful authentication takes the user to the Dashboard.

The public website does not maintain its own
authenticated user session.

The /dashboard route redirects to the real Dashboard.

Google authentication integration remains future work.

## Public website routes

| Route | Purpose |
|---|---|
| / | Home page |
| /about | About the club |
| /contact | Contact form and information |
| /login | Authentication entry |
| /dashboard | Dashboard redirect |

Unknown routes redirect to the home page.

## Public API

Public requests use relative /api URLs.

During development, Vite forwards these requests
to the Express backend on port 5000.

See [API.md](API.md) for the public API reference.

## Discipline galleries

The seven martial arts galleries use bundled drawings
and photographs in public/disciplines and public/gallery.

Administrator-managed photographs remain future work.

The weekly training schedule is maintained separately.
Dynamic weekly schedule integration remains assigned
to another developer.

## Translations

English translations: src/locales/en.json

Finnish translations: src/locales/fi.json

Keep translation keys synchronized.

## Production build

    npm ci
    npm run build

The generated website is written to dist/.

For local build inspection:

    npm run preview

Vite preview is not a production hosting solution.

## Deployment requirements

- Serve the generated dist directory.
- Configure SPA route fallback.
- Forward /api requests to the Express backend.
- Configure VITE_DASHBOARD_URL before building.
- Configure the Dashboard public site URL.
- Use HTTPS and appropriate origin and iframe policies.
- Keep backend secrets on the server.

The development proxy does not automatically configure
production hosting.

## Dependency verification

    npm audit --omit=dev
    npm audit
    npm run build

Dependency audits do not replace application security
testing or production configuration review.

See [database documentation](../backend/DATABASE.md)
for database requirements and remaining integration work.
