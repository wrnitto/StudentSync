# /api — StudentSync local REST API (Prototype 2)

Node.js + Express API that the StudentSync client calls for all data. The API is the
**only** part of the app that talks to Supabase: it uses the service-role key for
database access and Supabase Auth for accounts. The browser never receives a Supabase key.

- Spec: [`openapi.yaml`](openapi.yaml)
- Smoke test: [`../tests/smoke.sh`](../tests/smoke.sh)
- Database scripts: [`../db/`](../db)

## Prerequisites

- Node.js 18+ (tested with Node 20)
- A Supabase project with `db/01_schema.sql`, `db/02_seed.sql` and (optionally)
  `db/03_policies.sql` run in that order (SQL Editor or `psql`)

## Setup

```bash
cd api
cp .env.example .env      # then fill in the values below
npm install
npm run dev               # http://localhost:3001 (restarts on file changes)
```

| Variable | Purpose |
|---|---|
| `PORT` | Port to listen on (default `3001`) |
| `API_KEY` | Shared key every request must send as `x-api-key` (local dev; blank disables the check) |
| `CLIENT_ORIGIN` | Browser origin allowed by CORS (default `http://localhost:5173`) |
| `SUPABASE_URL` | Project URL, e.g. `https://<project-ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-role key, used server-side for all queries. **Never commit or send to the client.** |
| `SUPABASE_ANON_KEY` | Anon key, used server-side only to sign students in with Supabase Auth |

Real keys live only in `api/.env`, which is ignored by git.

## Authentication

1. `POST /api/auth/register` or `POST /api/auth/login` returns `{ access_token, student }`.
2. Send `Authorization: Bearer <access_token>` on every other request.
3. The API verifies the token with Supabase Auth and scopes every query to that student's
   `student_id`. Another student's rows return `404`.

Passwords are handled by Supabase Auth; the `student` table never stores them.

## Endpoints

All requests need `x-api-key`. Everything except health, register and login also needs the bearer token.

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Create account and log in |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Current student |
| GET | `/api/courses` | List courses |
| POST | `/api/courses` | Create course (name + color) |
| GET | `/api/assignments?status=open\|completed\|all` | List assignments (`open` = highest priority first) |
| GET | `/api/assignments/:id` | Assignment with course and reminders |
| POST | `/api/assignments` | Create assignment (schedules the 24-hour reminder) |
| PATCH | `/api/assignments/:id` | Edit assignment (moving `due_at` moves the reminder) |
| POST | `/api/assignments/:id/complete` | Mark complete with optional notes (cancels pending reminders) |
| DELETE | `/api/assignments/:id` | Delete assignment and its reminders |
| POST | `/api/assignments/:id/reminders` | Add a custom reminder |
| GET | `/api/events` | List events (repeating events returned once with `recurrence_rule`) |
| GET | `/api/events/:id` | Get event |
| POST | `/api/events/check-conflicts` | Find overlapping events for a time range |
| POST | `/api/events` | Create event |
| PATCH | `/api/events/:id` | Edit event |
| DELETE | `/api/events/:id` | Delete event |
| GET | `/api/reminders?status=pending\|sent\|cancelled\|all` | List reminders |
| PATCH | `/api/reminders/:id` | Change a custom reminder's time |
| DELETE | `/api/reminders/:id` | Remove a custom reminder |

Errors are JSON: `{ "error": "...", "details": { "<field>": ["..."] } }`. Invalid input returns
`400`, a missing key or login `401`, unknown or other students' ids `404`, and invalid state changes
(e.g. completing twice) `409`.

### Business rules

- **Priority** is `1` (low), `2` (medium) or `3` (high).
- **Events** need `end_at` after `start_at`. `recurrence_rule` is `null`, `FREQ=DAILY` or `FREQ=WEEKLY`.
- **Conflicts** are checked against one-time and repeating events (180 days ahead). The API reports
  conflicts; the student decides whether to save anyway.
- **Reminders**: each unfinished assignment gets an `automatic_24h` reminder 24 hours before it is due,
  if that time is still in the future. Custom reminders must be in the future and before the due date.
  Completing an assignment cancels its pending reminders. Sending notifications is outside Prototype 2;
  reminders are stored and shown in the app.

## Smoke test

With the API running and the seed data loaded, from the repo root:

```bash
BASE_URL=http://localhost:3001 AUTH=local-dev-key bash tests/smoke.sh
```

It logs in as the seeded demo student, exercises the GET and write endpoints plus error cases,
cleans up what it created, and exits non-zero on the first failure.

## Layout

```
api/
  src/
    index.js             # starts the server
    app.js               # Express app, middleware, routers, error handler
    lib/                 # Supabase clients, validation, recurrence, reminders, errors
    middleware/          # x-api-key check, bearer-token student auth
    routes/              # auth, courses, assignments, events, reminders
  openapi.yaml
  .env.example
```

---

## Prototype 1 plan (kept for reference)

The original Prototype 1 placeholder is preserved below. Prototype 2 replaced the proposed
`pg`/`bcrypt`/`express-session` stack with Supabase (service-role client + Supabase Auth), as
required by the Prototype 2 assignment.

This folder will contain the StudentSync back end: a JSON REST API for accounts, courses, assignments/events, conflict checks, and reminders.

**Status (Prototype 1):** placeholder only. No application code yet.

### Proposed stack (not final)

- Node.js (LTS) + Express
- `pg` (node-postgres) for PostgreSQL access
- `bcrypt` for password hashing
- `express-session` + `connect-pg-simple` for login sessions (HTTP-only cookies)
- `node-cron` for the scheduled reminder job
- Jest + Supertest for API tests

### Planned layout (created when development starts)

```
api/
  src/
    routes/            # Express routers (auth, courses, items, reminders)
    controllers/       # request handlers
    services/          # business logic (conflict checks, reminders)
    db/                # database connection and queries
    middleware/        # auth guard, validation, error handling
    jobs/              # scheduled jobs (reminder sender)
    app.js
    server.js
  tests/
  .env.example         # e.g. DATABASE_URL, SESSION_SECRET
  package.json
```

See Part B of [`docs/PRD.md`](../docs/PRD.md) for the DRAFT endpoints and data model.
