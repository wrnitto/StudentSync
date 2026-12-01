-- StudentSync — Prototype 2 schema
-- Tables and columns follow the Analyst's Data Schema Document (Specification 2):
-- STUDENT, COURSE, ASSIGNMENT, EVENT, REMINDER.
-- Re-runnable: drops and recreates the StudentSync tables (data is lost).
-- Run in the Supabase SQL editor (or psql), then run 02_seed.sql.

drop table if exists public.reminder cascade;
drop table if exists public.event cascade;
drop table if exists public.assignment cascade;
drop table if exists public.course cascade;
drop table if exists public.student cascade;

-- STUDENT: a college student's personal account.
-- Passwords are handled by Supabase Auth (auth.users), never stored here.
create table public.student (
  student_id   uuid primary key references auth.users (id) on delete cascade,
  email        text not null unique,
  display_name text,
  created_at   timestamptz not null default now()
);

-- COURSE: a class belonging to one student, with an identifying color.
create table public.course (
  course_id   uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.student (student_id) on delete cascade,
  course_name text not null check (length(trim(course_name)) > 0),
  color       text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  -- Lets ASSIGNMENT/EVENT enforce "course must belong to the same student".
  unique (course_id, student_id)
);

-- ASSIGNMENT: schoolwork with a deadline, priority and completion info.
create table public.assignment (
  assignment_id    uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.student (student_id) on delete cascade,
  course_id        uuid,
  title            text not null check (length(trim(title)) > 0),
  due_at           timestamptz not null,
  description      text,
  priority         integer not null check (priority between 1 and 3),
  is_completed     boolean not null default false,
  completed_at     timestamptz,
  completion_notes text,
  foreign key (course_id, student_id) references public.course (course_id, student_id)
);

-- EVENT: a scheduled activity (class meeting, work shift, personal appointment).
create table public.event (
  event_id        uuid primary key default gen_random_uuid(),
  student_id      uuid not null references public.student (student_id) on delete cascade,
  course_id       uuid,
  title           text not null check (length(trim(title)) > 0),
  event_type      text not null check (length(trim(event_type)) > 0),
  start_at        timestamptz not null,
  end_at          timestamptz not null,
  description     text,
  color           text check (color is null or color ~ '^#[0-9A-Fa-f]{6}$'),
  recurrence_rule text, -- null/blank = one-time event
  check (end_at > start_at),
  foreign key (course_id, student_id) references public.course (course_id, student_id)
);

-- REMINDER: automatic 24-hour, custom, or follow-up notification for an assignment.
create table public.reminder (
  reminder_id   uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignment (assignment_id) on delete cascade,
  scheduled_at  timestamptz not null,
  reminder_type text not null check (reminder_type in ('automatic_24h', 'custom', 'follow_up')),
  status        text not null default 'pending' check (status in ('pending', 'sent', 'cancelled')),
  sent_at       timestamptz
);

create index course_student_id_idx on public.course (student_id);
create index assignment_student_id_idx on public.assignment (student_id);
create index assignment_course_id_idx on public.assignment (course_id);
create index event_student_id_idx on public.event (student_id);
create index event_course_id_idx on public.event (course_id);
create index reminder_assignment_id_idx on public.reminder (assignment_id);

-- Row level security with no policies: Supabase's public Data API (anon and
-- authenticated keys) cannot read or write these tables. The API's service-role
-- key bypasses RLS and scopes every query by student_id.
alter table public.student    enable row level security;
alter table public.course     enable row level security;
alter table public.assignment enable row level security;
alter table public.event      enable row level security;
alter table public.reminder   enable row level security;

-- Newer Supabase projects do not grant table privileges to the API roles by
-- default. Only the backend's service_role gets access; anon and authenticated
-- (the public Data API keys) get none.
revoke all on public.student, public.course, public.assignment, public.event, public.reminder from anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.student, public.course, public.assignment, public.event, public.reminder to service_role;
