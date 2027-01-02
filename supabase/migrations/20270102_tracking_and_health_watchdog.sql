-- Migration: Align user_roadmap_assessments track constraint with vstep/vnu-bac-3 and add watchdog_records table
-- Idempotent & safe for re-run. Strictly service_role only for public.watchdog_records.

alter table public.user_roadmap_assessments
  drop constraint if exists user_roadmap_assessments_track_check;

alter table public.user_roadmap_assessments
  add constraint user_roadmap_assessments_track_check
  check (track in ('cefr', 'thpt', 'toeic', 'vstep', 'vnu-bac-3'));

update public.user_roadmap_assessments
set track = details->>'examType'
where track = 'cefr'
  and details->>'examType' in ('vnu-bac-3', 'vstep');

create table if not exists public.watchdog_records (
  id text primary key,
  record_type text not null check (record_type in ('error_group', 'patrol_snapshot', 'config')),
  fingerprint text,
  role_bucket text,
  severity text check (severity is null or severity in ('critical', 'error', 'warning')),
  status text not null default 'open' check (status in ('open', 'muted', 'resolved')),
  hit_count integer not null default 1,
  payload jsonb not null default '{}'::jsonb,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_watchdog_records_type_status_seen
  on public.watchdog_records (record_type, status, last_seen_at desc);

create index if not exists idx_watchdog_records_role_status
  on public.watchdog_records (role_bucket, status)
  where record_type = 'error_group';

alter table public.watchdog_records enable row level security;
revoke all on table public.watchdog_records from anon, authenticated;
