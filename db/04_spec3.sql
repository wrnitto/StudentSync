-- StudentSync — Specification 3 migration (Prototype 3)
-- Adds the two columns from the Level 3 Data Schema Document. Non-destructive and re-runnable:
-- existing students, courses, assignments, events and reminders are kept.
-- Run once in the Supabase SQL editor after 01–03.

-- COURSE.description: required course materials or class notes.
alter table public.course
  add column if not exists description text;
alter table public.course drop constraint if exists course_description_length;
alter table public.course
  add constraint course_description_length check (description is null or length(description) <= 2000);

-- ASSIGNMENT.marked_for_review: review flag, which applies only to completed assignments.
alter table public.assignment
  add column if not exists marked_for_review boolean not null default false;
alter table public.assignment drop constraint if exists assignment_review_requires_completion;
alter table public.assignment
  add constraint assignment_review_requires_completion check (not marked_for_review or is_completed);

-- Repeat dropdown: daily, weekly or monthly (blank = one-time).
alter table public.event drop constraint if exists event_recurrence_rule_check;
alter table public.event
  add constraint event_recurrence_rule_check
  check (recurrence_rule is null or recurrence_rule in ('', 'FREQ=DAILY', 'FREQ=WEEKLY', 'FREQ=MONTHLY'));

-- Materials descriptions for the seeded demo courses only (02_seed.sql IDs), if still empty.
update public.course set description = 'Textbook: Software Engineering (Sommerville, 10th ed.); laptop with Node 20 and Git.'
  where course_id = 'c0000000-0000-4000-8000-000000000001' and description is null;
update public.course set description = 'They Say / I Say (5th ed.); printed drafts for peer review.'
  where course_id = 'c0000000-0000-4000-8000-000000000003' and description is null;
update public.course set description = 'Scientific calculator; course reader from the bookstore.'
  where course_id = 'c0000000-0000-4000-8000-000000000002' and description is null;
update public.course set description = 'Lab manual and safety goggles; Campbell Biology (12th ed.).'
  where course_id = 'c0000000-0000-4000-8000-000000000004' and description is null;
update public.course set description = 'The American Yawp (online); notebook for primary-source notes.'
  where course_id = 'c0000000-0000-4000-8000-000000000005' and description is null;

notify pgrst, 'reload schema';
