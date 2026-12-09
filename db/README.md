# /db — Supabase SQL scripts (Prototypes 2 and 3)

Run these in order on the Supabase project (SQL Editor, or `psql "$SUPABASE_DB_URL" -f <file>`):

| File | What it does |
|---|---|
| `01_schema.sql` | Creates `student`, `course`, `assignment`, `event`, `reminder` exactly as in the Analyst's Specification 2, with keys, checks and indexes. Drops the tables first, so it resets all app data. |
| `02_seed.sql` | Fake demo data: 3 students (Supabase Auth users), 5 courses, 5 assignments, 5 events, 5 reminders. Dates are relative to the day it runs (America/Los_Angeles). Safe to re-run; it replaces only the demo rows. |
| `03_policies.sql` | Re-applies Row Level Security (01 already enables it) on every table with no policies, so the anon/authenticated keys cannot read or write data. The API uses the service-role key, which bypasses RLS. |
| `04_spec3.sql` | Specification 3 migration (non-destructive, re-runnable): adds `course.description` (required materials, nullable text), `assignment.marked_for_review` (boolean, default `false`, only allowed when completed), allows `FREQ=MONTHLY` repeats and fills in descriptions for the demo courses. Run after 01–03; production was migrated with this file only, without resetting data. |

Demo logins (all fake): `maya.johnson@example.com`, `carlos.rivera@example.com`,
`priya.patel@example.com`, password `StudentSync123!`.

## Key rules enforced by the schema

- `student.student_id` is the Supabase Auth user id (`auth.users.id`); passwords live only in Supabase Auth.
- Courses belong to one student; composite foreign keys stop an assignment or event from using another student's course.
- `assignment.priority` is 1 (low), 2 (medium) or 3 (high).
- `assignment.marked_for_review` can only be `true` on a completed assignment (Specification 3); completed assignments stay stored.
- `course.description` holds required materials or class notes (up to 2000 characters).
- `event.recurrence_rule` is blank/null (one-time), `FREQ=DAILY`, `FREQ=WEEKLY` or `FREQ=MONTHLY`.
- `event.end_at` must be after `event.start_at`. The API accepts `event_type` values `class_meeting`, `work_shift` and `personal_appointment`.
- `reminder.reminder_type` is `automatic_24h`, `custom` or `follow_up`; `status` is `pending`, `sent` or `cancelled`.
- Deleting a student deletes their data; deleting an assignment deletes its reminders.
- Table privileges are granted only to `service_role` (the API); `anon` and `authenticated` have none, and RLS is on as a second layer.
