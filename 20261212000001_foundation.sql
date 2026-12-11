-- ============================================================
-- Postloom — Foundation migration
-- Convention: YYYYMMDDHHMMSS_description.sql
-- All timestamps are timestamptz and interpreted as UTC.
-- Foundation scope ONLY: shared job registry, job events,
-- audit events, notifications, integration config metadata.
-- Domain tables (pages, content, publications, analytics)
-- are added in their own milestones.
-- ============================================================

create extension if not exists pgcrypto;

-- Reusable updated_at trigger.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ------------------------------------------------------------
-- jobs: the authoritative application job record.
-- Supabase Queues (PGMQ) messages are delivery mechanics only
-- and must never replace this table. External side effects must
-- be idempotent (idempotency_key) and reconcilable (checkpoint).
-- ------------------------------------------------------------
create table public.jobs (
  id                uuid primary key default gen_random_uuid(),
  job_type          text not null check (job_type in
                    ('import','media_archive','ai_generation','publishing',
                     'analytics_sync','maintenance','system')),
  status            text not null default 'pending' check (status in
                    ('pending','running','succeeded','failed','cancelled',
                     'needs_attention')),
  correlation_id    uuid not null default gen_random_uuid(),
  payload           jsonb not null default '{}'::jsonb,
  related_entities  jsonb not null default '[]'::jsonb,
  attempt_count     integer not null default 0 check (attempt_count >= 0),
  max_attempts      integer not null default 5 check (max_attempts > 0),
  checkpoint        jsonb,
  last_error        text,
  idempotency_key   text unique,
  started_at        timestamptz,
  finished_at       timestamptz,
  owner_id          uuid not null default auth.uid()
                    references auth.users(id) on delete cascade,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index jobs_active_idx on public.jobs (status)
  where status in ('pending','running','needs_attention');
create index jobs_type_created_idx on public.jobs (job_type, created_at desc);
create index jobs_owner_created_idx on public.jobs (owner_id, created_at desc);

create trigger jobs_set_updated_at before update on public.jobs
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- job_events: append-only event history per job.
-- Written via service role only (Edge Functions / workers).
-- ------------------------------------------------------------
create table public.job_events (
  id          bigint generated always as identity primary key,
  job_id      uuid not null references public.jobs(id) on delete cascade,
  severity    text not null default 'info'
              check (severity in ('info','warning','error','critical')),
  step        text not null,
  message     text not null,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index job_events_job_created_idx
  on public.job_events (job_id, created_at);

-- ------------------------------------------------------------
-- audit_events: append-only application audit history.
-- Written via service role only; readable by the owner.
-- ------------------------------------------------------------
create table public.audit_events (
  id           bigint generated always as identity primary key,
  actor        text not null default 'owner',
  action       text not null,
  entity_type  text,
  entity_id    text,
  severity     text not null default 'info'
               check (severity in ('info','warning','error','critical')),
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

create index audit_events_created_idx on public.audit_events (created_at desc);
create index audit_events_entity_idx on public.audit_events (entity_type, entity_id);

-- ------------------------------------------------------------
-- notifications: in-app notifications, severity-tiered.
-- ------------------------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid()
              references auth.users(id) on delete cascade,
  severity    text not null default 'info'
              check (severity in ('info','warning','error','critical')),
  title       text not null,
  body        text,
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index notifications_unread_idx
  on public.notifications (owner_id, created_at desc)
  where read_at is null;

-- ------------------------------------------------------------
-- integration_configs: NON-SECRET metadata and health only.
-- Credentials live exclusively in Edge Function secrets.
-- Never add plaintext tokens/keys to this table.
-- ------------------------------------------------------------
create table public.integration_configs (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null default auth.uid()
                    references auth.users(id) on delete cascade,
  provider          text not null
                    check (provider in ('meta','google_drive','gemini','groq')),
  display_name      text not null,
  status            text not null default 'not_configured'
                    check (status in
                    ('not_configured','connected','degraded','disconnected','error')),
  config            jsonb not null default '{}'::jsonb,
  last_validated_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (owner_id, provider)
);

create trigger integration_configs_set_updated_at
  before update on public.integration_configs
  for each row execute function public.set_updated_at();

-- ============================================================
-- Row Level Security
-- Single-owner application, but policies are explicit and
-- defense-in-depth: the database never trusts "nobody else
-- will connect".
-- ============================================================
alter table public.jobs enable row level security;
alter table public.job_events enable row level security;
alter table public.audit_events enable row level security;
alter table public.notifications enable row level security;
alter table public.integration_configs enable row level security;

-- Owner has full control of their job records.
create policy jobs_owner_all on public.jobs for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Owner reads events for their own jobs; writes are service-role only.
create policy job_events_owner_select on public.job_events for select
  using (exists (
    select 1 from public.jobs j
    where j.id = job_events.job_id and j.owner_id = auth.uid()
  ));

-- Audit history is owner-readable, service-role writable.
create policy audit_events_owner_select on public.audit_events for select
  using (auth.role() = 'authenticated');

create policy notifications_owner_all on public.notifications for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy integration_configs_owner_all on public.integration_configs for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
