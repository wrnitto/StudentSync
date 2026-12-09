# StudentSync

StudentSync is a **mobile-first web application that helps college students organize schoolwork and personal responsibilities in one place.** The selected user stories cover managing assignments and events with dates and times, email/password accounts, course colors, importance ratings, conflict detection before saving timed events, weekly and monthly calendar views, completing tasks, and deadline and follow-up reminders (see [`docs/PRD.md`](docs/PRD.md)).

## Current stage: Prototype 3 (deployed on AWS)

**Live app:** https://studentsync.amplify.app (public start page; private pages require login)
**Live API:** https://onqm2eonc9.execute-api.us-east-2.amazonaws.com (every request needs the `x-api-key` header)

Prototype 3 implements the Analyst's Level 3 Specification and deploys the app to AWS (region `us-east-2`) against the same Supabase project, database, accounts and seed data. The database was migrated in place with [`db/04_spec3.sql`](db/04_spec3.sql); nothing was reset.

| Part | Where it runs |
|---|---|
| Client (`client/`) | AWS Amplify Hosting (Gen 3), built from this repo's `client/` folder with `npm ci` and `npm run build` |
| API (`api/`) | The same Express app wrapped by `serverless-http` ([`api/src/lambda.js`](api/src/lambda.js)) on AWS Lambda (Node.js 20) behind an API Gateway HTTP API, deployed with Serverless Framework v3 ([`api/serverless.yml`](api/serverless.yml)) |
| Database and auth | The existing Supabase project, reached only by the API |
| Secrets | SSM Parameter Store under `/studentsync/prod/` (service-role and anon keys as SecureStrings). They never reach the browser or GitHub |
| AWS permissions | A scoped deploy role and a pre-created Lambda role ([`deploy/aws/`](deploy/aws)). No `AdministratorAccess` |

### What the app does

- Create an account, log in and log out (Supabase Auth through the API). Passwords need at least 6 characters, one special character and a matching confirmation.
- **Dashboard:** up to three upcoming assignments, three events this week and three reminders (all records stay stored). **Quick Add** opens an assignment or event pop-up that saves through the API and returns to the Dashboard.
- **Courses:** create and edit courses with a name, color and required-materials description.
- **Task List:** open assignments grouped by importance, each with **✓ Complete** and **Edit** buttons. **Completed Work** lists finished assignments with notes and a **Mark for Review** toggle.
- **Calendar:** opens on the **Weekly View**, which outlines overlapping events and lists them in a warning. The **Monthly View** opens a large pop-up with everything on a selected date. Both show the course color legend.
- **Add/Edit Item:** assignments and events with course, date and time, priority, description and reminders. Events use a simple repeat dropdown (none, daily, weekly or monthly) and warn about overlaps before saving.
- Each student only sees and changes their own data. The API scopes every query to the logged-in student, and Supabase RLS blocks direct table access.

### Demo users

All demo data is fake. Password for every demo user: `StudentSync123!`

| Email | Data |
|---|---|
| `maya.johnson@example.com` | 3 courses with assignments, events and reminders (best for a demo) |
| `carlos.rivera@example.com` | 1 course |
| `priya.patel@example.com` | 1 course |

You can also create your own account from the start page.

### How it was tested (Prototype 3)

- `BASE_URL=<API URL> AUTH=<API key> bash tests/smoke.sh` against the live API: 50/50 checks pass (adds Spec 3 checks: special-character password, course description and edit, Mark for Review only on completed work, monthly repeat).
- Specification 3 browser suite on the live site: 18/18 pass (Quick Add pop-ups, three-item Dashboard previews, Course Management, direct Complete/Edit on the Task List, Mark for Review, Weekly-first Calendar, Monthly date pop-up, overlap warning, repeat dropdown, student isolation and logout).
- Prototype 2 regression browser suite on the live site: 21/21 pass (sign-up, login, CRUD, calendar views, reminders, logout).
- A monthly event at 11:30 PM stays on the same date after the March daylight-saving change.
- User isolation: one demo student gets 404 when reading, editing or deleting another student's records; missing or invalid tokens get 401.
- The browser only contacts the Amplify site and the API Gateway URL, never Supabase.
- CORS allows only `https://studentsync.amplify.app`; API Gateway throttles to 10 requests/second (burst 20).

### Deploying

1. One-time AWS setup (account owner): run `bash deploy/aws/setup-deployer.sh <email>` in CloudShell (`us-east-2`). It creates the Lambda role `studentsync-api-lambda-role`, the deploy policy and role, a budget alert, and prints 12-hour deploy credentials.
2. Store the server-side values in SSM: `/studentsync/prod/SUPABASE_URL`, `CLIENT_ORIGIN` (String) and `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `API_KEY` (SecureString).
3. Deploy the API: `cd api && npm ci && npx serverless@3 deploy --stage prod`. The output prints the API URL.
4. In Amplify (app `studentsync`), set `VITE_API_URL` (API URL) and `VITE_API_KEY` (same value as `API_KEY`), then redeploy. Pushing to the connected branch also redeploys.

To shut everything down after grading, follow [`deploy/aws/TEARDOWN.md`](deploy/aws/TEARDOWN.md).

### Known limitations

- `VITE_API_KEY` is built into the public JavaScript bundle, so it only stops casual direct API use. Student data is protected by the login token, not by this key.
- Amplify Gen 3 has no rewrite rules, so the build writes a copy of `index.html` for every client route ([`client/scripts/spa-fallback.mjs`](client/scripts/spa-fallback.mjs)). Edit Item uses a query address (`/edit?kind=…&id=…`) so it reloads correctly. The separate Task Details page was removed by Specification 3; old `/tasks/details?id=…` links open Edit Item instead.
- Reminders are shown in the app; no emails or push notifications are sent.
- Overlap warnings do not block saving (Specification 3 leaves blocking to the builder). Monthly repeats skip months without that day (e.g. the 31st). The API checks monthly overlaps in `APP_TIME_ZONE` (default `America/Los_Angeles`), so students in another time zone may see a monthly overlap without a warning.
- When a deadline moves inside the 24-hour window, the automatic reminder is not recreated, because its time would already have passed.
- The API key and AWS credentials are rotated manually; there is no CI/CD pipeline for the API.
- The first request after a period of no traffic is slower while Lambda starts.

## Previous stage: Prototype 2 (working local prototype)

Prototype 2 turns the scaffold into a working, mobile-first app that runs locally:

- **Database** ([`db/`](db)): Supabase Postgres schema matching the Analyst's Specification 2 (`student`, `course`, `assignment`, `event`, `reminder`), realistic seed data, and RLS lock-down.
- **API** ([`api/`](api)): Node.js + Express REST API backed by Supabase, documented in [`api/openapi.yaml`](api/openapi.yaml). It is the only component that talks to Supabase.
- **Client** ([`client/`](client)): React + Vite app with one page for each box on the hand-drawn site map. It calls the API only.
- **Smoke test** ([`tests/smoke.sh`](tests/smoke.sh)): cURL checks of the API that exit non-zero on failure.

### Run it locally

1. In the Supabase SQL Editor (or with `psql`), run `db/01_schema.sql`, `db/02_seed.sql`, then `db/03_policies.sql`.
2. Start the API: `cd api && cp .env.example .env` (fill in the Supabase values), `npm install`, `npm run dev` → http://localhost:3001
3. Start the client: `cd client && cp .env.example .env`, `npm install`, `npm run dev` → http://localhost:5173
4. Log in with the seeded demo student `maya.johnson@example.com` / `StudentSync123!` (fake data), or create an account.
5. Optional: `bash tests/smoke.sh` with the API running.

Details: [`api/README.md`](api/README.md), [`client/README.md`](client/README.md), [`db/README.md`](db/README.md).

## Previous stage: Prototype 1 (scaffolding)

Prototype 1 is a **scaffolding** milestone. It is **not** the working application and **not** the final UI design. Its purpose is to set up the foundation for later development:

- the **project structure** (`/client`, `/api`, `/database`, `/docs`),
- the **technical plan** and requirements ([`docs/PRD.md`](docs/PRD.md)),
- the **development tasks** with acceptance criteria ([`docs/TASKS.md`](docs/TASKS.md)),
- the **workspace rules** for naming, commits, branching, and reviews ([`docs/WORKSPACE_RULES.md`](docs/WORKSPACE_RULES.md)), and
- a placeholder for the **site map** ([`docs/SITEMAP.md`](docs/SITEMAP.md)). The site map itself is hand-drawn and submitted separately.

Prototype 1 contained no runnable application code; that was added in Prototype 2.

## Repository structure

```
StudentSync/
├── client/          # Front-end application (React + Vite). Placeholder in Prototype 1, working in Prototype 2
├── api/             # Back-end REST API (Node.js + Express + Supabase). Placeholder in Prototype 1, working in Prototype 2
├── db/              # Prototype 2 SQL: 01_schema.sql, 02_seed.sql, 03_policies.sql (run in order)
├── tests/           # API smoke test (smoke.sh); set BASE_URL and AUTH to test the live API
├── deploy/aws/      # Prototype 3 IAM policies and deployer setup script
├── database/        # Database schema, migrations, and seed data (proposed: PostgreSQL)
│   ├── migrations/  # Numbered SQL migrations (added in later prototypes)
│   └── seeds/       # Demo/sample data (added in later prototypes)
├── docs/            # Project documentation
│   ├── PRD.md               # Product Requirements Document
│   ├── TASKS.md             # Development task list with acceptance criteria
│   ├── WORKSPACE_RULES.md   # Naming, commits, branching, and PR/review process
│   └── SITEMAP.md           # Placeholder: the site map is hand-drawn and submitted separately
├── .gitignore
└── README.md
```

Each folder has its own `README.md` describing what will go there.

## Proposed technology

These are proposed technical choices for future prototypes, not product requirements.

| Layer | Proposed technology |
|---|---|
| Front end (`/client`) | React, Vite, React Router, FullCalendar, CSS (mobile-first) |
| Back end (`/api`) | Node.js, Express, bcrypt, express-session, node-cron |
| Database (`/database`) | PostgreSQL with SQL migrations |
| Testing and quality | Vitest, Jest + Supertest, ESLint, Prettier, GitHub Actions |

See [Part B of `docs/PRD.md`](docs/PRD.md#part-b-proposed-technical-decisions-for-future-prototypes) for the proposed architecture and the DRAFT API endpoints and data model.

## How future development will be organized

Development will happen in **phases**, each delivered in a later prototype. Each phase leaves the app working, with more features than the phase before:

| Phase | Focus | User stories |
|---|---|---|
| 0 | Scaffolding and documentation (**Prototype 1**) | — |
| 1 | Project setup and accounts (register, log in, log out) | US-03 |
| 2 | Add, edit, and delete assignments, tasks, and events with dates and times | US-01, US-02 |
| 3 | Course colors, importance ratings, To-Do list, completing work | US-04, US-05, US-08, US-09 |
| 4 | Weekly and monthly calendar views and conflict detection | US-06, US-07 |
| 5 | Deadline and follow-up reminders | US-10, US-11 |
| 6 | Responsive polish, demo data, deployment | — |

Workflow summary (details in [`docs/WORKSPACE_RULES.md`](docs/WORKSPACE_RULES.md)):

1. Each task in [`docs/TASKS.md`](docs/TASKS.md) becomes a GitHub issue.
2. Work happens on a short-lived branch, for example `feature/T-2.2-item-crud-api`.
3. Commits follow Conventional Commits, for example `feat(api): add item CRUD endpoints`.
4. Changes are merged into `main` through a pull request after at least one teammate approves it. This also applies to PRs opened by Devin.
5. A task is done only when all of its acceptance criteria are met.

## Out of scope

Canvas/LMS importing, assignment submission, grade calculation, instructor or employer accounts, shared calendars, messaging, payments, external appointment booking, automatic study scheduling, and automatic conflict resolution are **not** part of StudentSync. See [`docs/PRD.md`](docs/PRD.md#a4-out-of-scope).
