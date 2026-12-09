# /client — StudentSync front end (Prototype 2)

Mobile-first React + Vite single-page app. It gets all data from the local StudentSync API
([`../api`](../api)) through [`src/lib/api.js`](src/lib/api.js) and never calls Supabase directly
(there is no Supabase package or key in the client).

## Run locally

```bash
cd client
cp .env.example .env     # VITE_API_URL and VITE_API_KEY (must match API_KEY in api/.env)
npm install
npm run dev              # http://localhost:5173 (the API must be running on :3001)
npm run lint
npm run build
```

## Pages (1:1 with the hand-drawn site map)

| Site map box | Route | File |
|---|---|---|
| StudentSync Start Page | `/` | [`src/pages/StartPage.jsx`](src/pages/StartPage.jsx) |
| Login Page | `/login` | [`src/pages/LoginPage.jsx`](src/pages/LoginPage.jsx) |
| Create Account Page | `/create-account` | [`src/pages/CreateAccountPage.jsx`](src/pages/CreateAccountPage.jsx) |
| Dashboard (Main Student View) | `/dashboard` | [`src/pages/DashboardPage.jsx`](src/pages/DashboardPage.jsx) |
| Add Assignment/Event | `/add` | [`src/pages/AddItemPage.jsx`](src/pages/AddItemPage.jsx) |
| Edit Item | `/edit?kind=…&id=…` | [`src/pages/EditItemPage.jsx`](src/pages/EditItemPage.jsx) |
| Task List | `/tasks` | [`src/pages/TaskListPage.jsx`](src/pages/TaskListPage.jsx) |
| Completed Work | `/tasks/completed` | [`src/pages/CompletedWorkPage.jsx`](src/pages/CompletedWorkPage.jsx) |
| Task Details | `/tasks/details?id=…` | [`src/pages/TaskDetailsPage.jsx`](src/pages/TaskDetailsPage.jsx) |
| Calendar | `/calendar` | [`src/pages/CalendarPage.jsx`](src/pages/CalendarPage.jsx) |
| Monthly View | `/calendar/monthly` | [`src/pages/MonthlyViewPage.jsx`](src/pages/MonthlyViewPage.jsx) |
| Weekly View | `/calendar/weekly` | [`src/pages/WeeklyViewPage.jsx`](src/pages/WeeklyViewPage.jsx) |

Navigation follows the site map: Start → Login / Create Account → Dashboard; Dashboard → Add
Assignment/Event (→ Edit Item), Task List (→ Completed Work, Task Details → Edit Item) and
Calendar (→ Monthly View, Weekly View). A header bar links back to the Dashboard, Task List,
Calendar and Add from every logged-in page.

## Forms and validation

Every form validates on the client before calling the API and shows messages next to each field
(required fields, email format, password length/match, end time after start time, priority
chosen, custom reminder in the future and before the due date). Field errors returned by the API
are shown the same way. Saving a timed event first calls `POST /api/events/check-conflicts` and asks
the student to confirm or change the time when it overlaps another event.

## Layout

```
client/src/
  lib/          # api.js (only module that calls the server), auth context, formatting, recurrence
  components/   # layout, shared form (ItemForm), fields, calendar, priority bars
  pages/        # one component per site-map page
```

---

## Prototype 1 plan (kept for reference)

This folder will contain the StudentSync front end: a mobile-first single-page web app.

**Status (Prototype 1):** placeholder only. No application code yet.

### Proposed stack (not final)

- React + Vite (JavaScript)
- React Router for page routing
- FullCalendar (or a similar library) for weekly and monthly calendar views
- Mobile-first, responsive CSS
- Vitest + React Testing Library for component tests

### Planned layout (created when development starts)

```
client/
  public/              # static assets (icons, manifest)
  src/
    api/               # functions that call the /api back end
    components/        # reusable UI components
    pages/             # one component per screen (screens follow the hand-drawn site map)
    hooks/             # shared React hooks
    styles/            # global CSS and variables
    App.jsx
    main.jsx
  .env.example         # e.g. VITE_API_URL=http://localhost:4000
  package.json
```

See Part B of [`docs/PRD.md`](../docs/PRD.md) for the proposed architecture and [`docs/TASKS.md`](../docs/TASKS.md) for the work planned for this folder.
