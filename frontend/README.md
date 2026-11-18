# Sports club – frontend

Website for a longsword club. Members sign up for trainings, instructors mark attendance and verify level-ups, the admin manages members, instructors, sessions and statistics. English and Finnish.

**Stack:** React + Vite + Tailwind + react-i18next · Firebase Authentication · Recharts

Levels: **Beginner → Intermediate → Advanced** (3 levels, set in `src/lib/levels.js`). A member asks an instructor to verify them, then the admin approves and the level goes up.

---

## Run it

You need **Node.js 18 or newer** (`node -v` to check).

```bash
cd sports-club-frontend
copy .env.example .env      # Mac / Git Bash: cp .env.example .env
npm install
npm run dev
```

Open **http://localhost:5173** in Chrome. Keep the terminal open while you work. Saved changes show in the browser right away.

No backend is needed yet: the site uses a **fake backend** (`src/mock/mockApi.js`) that saves data in your browser. Each teammate has their own copy of the data. "Reset demo data" on the login page starts over.

### Demo people (click them on the login page)

| Who | Role |
|---|---|
| Aino Virtanen | Admin |
| Mikko Laine | Instructor, teaches up to Advanced |
| Elina Mäkelä | Instructor, teaches up to Intermediate |
| Leo Hämäläinen | Member, Intermediate |
| Emma Koskinen | Member, Beginner, has a level-up request waiting for Mikko |
| Sofia Rantanen | Member, Intermediate, request waiting for the admin |

**Try the level-up flow:** Emma → Account → see her request. Log out → Mikko → Account → Verify. Log out → Aino → Admin → Level-ups → Approve. Emma is now Intermediate.

---

## Settings (`.env`)

| Setting | Values |
|---|---|
| `VITE_USE_MOCK` | `true` = fake backend in the browser. `false` = real backend on port 3001 |
| `VITE_AUTH_MODE` | `dev` = click a demo person. `firebase` = real login with Google, Facebook, Apple, email |

Restart `npm run dev` after changing `.env`.

### When the backend is ready
Set `VITE_USE_MOCK=false`. The backend must follow **API.md**. That is the only change on the frontend side.

### Turn on Firebase login
1. https://console.firebase.google.com → **Add project**.
2. **Authentication → Sign-in method** → enable **Email/Password** and **Google** (Facebook needs an app from developers.facebook.com, Apple needs a paid Apple developer account).
3. **Project settings → Your apps → Web (</>)** → copy the values into `.env` and set `VITE_AUTH_MODE=firebase`.

With the fake backend, a new Firebase login becomes a Beginner member. Log in with a demo email (for example `admin@sportsclub.fi`, made in Firebase with email + password) to get that person's role.

---

## Where things are

| File | What it is |
|---|---|
| `src/App.jsx` | All pages and who may open them |
| `src/pages/Landing.jsx` | **Public Home page** (first page visitors see) |
| `src/pages/About.jsx` | **Public About us page** |
| `src/pages/Contact.jsx` | **Public Contact us page** + message form |
| `src/components/public/` | Menu, footer and shared blocks of the public pages |
| `src/data/clubInfo.js` | Club address, weekly timetable and instructors shown on the public pages |
| `src/pages/Login.jsx` | Login + sign-up (Google, Facebook, Apple, email) |
| `src/pages/Home.jsx` | "My page" after login (`/dashboard`) – different for member / instructor / admin |
| `src/pages/Calendar.jsx` | Month calendar + the selected day's trainings with instructor and who signed up |
| `src/pages/Account.jsx` | Profile, level-up request (member), verify requests (instructor) |
| `src/pages/Admin.jsx` | Admin tabs. Each tab is a file in `src/components/admin/` |
| `src/components/SessionCard.jsx` | One training: sign up / cancel / attendance ticks / remove |
| `src/components/Navbar.jsx` | Top menu |
| `src/components/LevelBadge.jsx` | Level bars ▮▮▯▯ and the big level meter |
| `src/components/admin/*Tab.jsx` | Members, Instructors, Level-ups, Sessions, Statistics, Messages |
| `src/context/AuthContext.jsx` | Who is logged in: `const { user, logout } = useAuth()` |
| `src/lib/api.js` | Every call to the backend: `await api('/sessions')` |
| `src/mock/mockApi.js` | Fake backend + demo data. Delete when the real backend is used |
| `src/locales/en.json`, `fi.json` | **All text on the site.** Add a key to both, use it with `t('key')` |
| `tailwind.config.js` | Club colors and fonts |
| `src/index.css` | Shared classes: `btn`, `card`, `input`, `h1`, `h2`… |

### Split between the two frontend developers
- **Frontend 1:** Login, Home, Contact, Navbar, translations
- **Frontend 2:** Calendar, Account, SessionCard, Admin tabs
- **Dashboard person:** `src/components/admin/StatsTab.jsx`
- **Backend:** read **API.md**
