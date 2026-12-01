-- StudentSync — Prototype 2 row level security
-- 01_schema.sql already enables RLS; this script re-applies it and is safe to re-run.
-- The client never talks to Supabase directly; only the local API does, using
-- the service role key (which bypasses RLS). Enabling RLS with no policies
-- blocks direct access to these tables with the anon key.

alter table public.student    enable row level security;
alter table public.course     enable row level security;
alter table public.assignment enable row level security;
alter table public.event      enable row level security;
alter table public.reminder   enable row level security;
