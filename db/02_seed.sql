-- StudentSync — Prototype 2 seed data (3–5 rows per table)
-- Run after 01_schema.sql. Re-runnable: removes and recreates the demo accounts.
-- Dates are relative to the current date (America/Los_Angeles) so the demo
-- always shows upcoming work.
--
-- Demo logins (fake test accounts, password for all: StudentSync123!)
--   maya.johnson@example.com   (main demo account)
--   carlos.rivera@example.com
--   priya.patel@example.com

create extension if not exists pgcrypto with schema extensions;

-- Local-time helpers for this script only.
create or replace function pg_temp.local_day(offset_days integer, at_time time)
returns timestamptz language sql as $$
  select ((date_trunc('day', now() at time zone 'America/Los_Angeles')
           + make_interval(days => offset_days) + at_time) at time zone 'America/Los_Angeles');
$$;
create or replace function pg_temp.this_week(weekday integer, at_time time) -- 1 = Monday
returns timestamptz language sql as $$
  select ((date_trunc('week', now() at time zone 'America/Los_Angeles')
           + make_interval(days => weekday - 1) + at_time) at time zone 'America/Los_Angeles');
$$;

-- Supabase Auth users (passwords are bcrypt-hashed by Supabase Auth's format).
-- Deleting them cascades to student and all of the student's data.
delete from auth.users where id in (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333'
);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
       extensions.crypt('StudentSync123!', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
       '', '', '', ''
from (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'maya.johnson@example.com'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'carlos.rivera@example.com'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'priya.patel@example.com')
) as u(id, email);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.id in (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333'
);

-- STUDENT (3)
insert into public.student (student_id, email, display_name, created_at) values
  ('11111111-1111-4111-8111-111111111111', 'maya.johnson@example.com',  'Maya Johnson', now() - interval '30 days'),
  ('22222222-2222-4222-8222-222222222222', 'carlos.rivera@example.com', 'Carlos Rivera', now() - interval '21 days'),
  ('33333333-3333-4333-8333-333333333333', 'priya.patel@example.com',   'Priya Patel',  now() - interval '14 days');

-- COURSE (5)
insert into public.course (course_id, student_id, course_name, color) values
  ('c0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'CSCI 430 Software Engineering', '#2563EB'),
  ('c0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'MATH 350 Probability',          '#16A34A'),
  ('c0000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'ENGL 130 Academic Writing',     '#DB2777'),
  ('c0000000-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'BIOL 101 Introductory Biology', '#EA580C'),
  ('c0000000-0000-4000-8000-000000000005', '33333333-3333-4333-8333-333333333333', 'HIST 201 United States History','#7C3AED');

-- ASSIGNMENT (5)
insert into public.assignment (assignment_id, student_id, course_id, title, due_at, description, priority, is_completed, completed_at, completion_notes) values
  ('a0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'c0000000-0000-4000-8000-000000000001',
   'Prototype 2 Submission', pg_temp.local_day(2, '23:59'),
   'Push the API, client and SQL scripts to GitHub and attach the screenshot PDF to Trello.', 3, false, null, null),
  ('a0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'c0000000-0000-4000-8000-000000000002',
   'Problem Set 6', pg_temp.local_day(4, '17:00'),
   'Sections 4.1–4.3: expected value and variance. Problems 1–10.', 2, false, null, null),
  ('a0000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'c0000000-0000-4000-8000-000000000003',
   'Reflection Essay Draft', pg_temp.local_day(6, '23:59'),
   'Two-page draft for peer review.', 1, false, null, null),
  ('a0000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'c0000000-0000-4000-8000-000000000002',
   'Problem Set 5', pg_temp.local_day(-3, '17:00'),
   'Sections 3.4–3.6: conditional probability.', 2, true, pg_temp.local_day(-4, '20:15'),
   'Finished all 8 problems. Review #7 (Bayes'' rule) before the midterm.'),
  ('a0000000-0000-4000-8000-000000000005', '22222222-2222-4222-8222-222222222222', 'c0000000-0000-4000-8000-000000000004',
   'Lab Report 3', pg_temp.local_day(3, '09:00'),
   'Enzyme activity lab write-up with graphs.', 3, false, null, null);

-- EVENT (5)
insert into public.event (event_id, student_id, course_id, title, event_type, start_at, end_at, description, color, recurrence_rule) values
  ('e0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'c0000000-0000-4000-8000-000000000001',
   'CSCI 430 Lecture', 'class_meeting', pg_temp.this_week(1, '10:00'), pg_temp.this_week(1, '11:15'),
   'OCNL 241', null, 'FREQ=WEEKLY'),
  ('e0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', null,
   'Shift at Campus Bookstore', 'work_shift', pg_temp.this_week(2, '16:00'), pg_temp.this_week(2, '20:00'),
   'Register and textbook returns.', '#F59E0B', 'FREQ=WEEKLY'),
  ('e0000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', null,
   'Dentist Appointment', 'personal_appointment', pg_temp.local_day(5, '14:00'), pg_temp.local_day(5, '15:00'),
   'Cleaning at Chico Dental.', '#0EA5E9', null),
  ('e0000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'c0000000-0000-4000-8000-000000000002',
   'MATH 350 Midterm Review Session', 'class_meeting', pg_temp.local_day(3, '18:00'), pg_temp.local_day(3, '19:30'),
   'Optional review led by the TA.', null, null),
  ('e0000000-0000-4000-8000-000000000005', '33333333-3333-4333-8333-333333333333', null,
   'Shift at Upper Crust Cafe', 'work_shift', pg_temp.this_week(3, '07:00'), pg_temp.this_week(3, '11:00'),
   null, '#64748B', 'FREQ=WEEKLY');

-- REMINDER (5)
insert into public.reminder (reminder_id, assignment_id, scheduled_at, reminder_type, status, sent_at) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', pg_temp.local_day(1, '23:59'), 'automatic_24h', 'pending', null),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', pg_temp.local_day(3, '17:00'), 'automatic_24h', 'pending', null),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', pg_temp.local_day(2, '09:00'), 'custom',        'pending', null),
  ('d0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000003', pg_temp.local_day(5, '23:59'), 'automatic_24h', 'pending', null),
  ('d0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000005', pg_temp.local_day(2, '09:00'), 'automatic_24h', 'pending', null);
