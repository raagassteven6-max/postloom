-- Postloom foundation: operational infrastructure only.
-- Apply through Supabase migrations. Timestamps are UTC.
create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

-- Trigger helper is not an API function. Trigger execution does not require
-- browser roles to have direct EXECUTE privileges.
revoke execute on function public.set_updated_at() from public, anon, authenticated, service_role;

-- Restrict future objects created by the postgres migration role in public.
-- New browser/API access must be granted explicitly in each domain migration.
alter default privileges for role postgres in schema public
  revoke all privileges on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all privileges on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to service_role;

-- Operational jobs are created and mutated by trusted server code only.
-- Edge Functions using service_role must set owner_id explicitly: auth.uid()
-- is null when a service-role-only client performs the insert.
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  job_type text not null check (job_type in ('import','media_archive','ai_generation','publishing','analytics_sync','maintenance','system')),
  status text not null default 'pending' check (status in ('pending','running','succeeded','failed','cancelled','needs_attention')),
  correlation_id uuid not null default gen_random_uuid(),
  payload jsonb not null default '{}'::jsonb,
  related_entities jsonb not null default '[]'::jsonb,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  max_attempts integer not null default 5 check (max_attempts > 0),
  checkpoint jsonb, last_error text, idempotency_key text unique,
  started_at timestamptz, finished_at timestamptz,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index jobs_active_idx on public.jobs(status) where status in ('pending','running','needs_attention');
create index jobs_type_created_idx on public.jobs(job_type, created_at desc);
create index jobs_owner_created_idx on public.jobs(owner_id, created_at desc);
create trigger jobs_set_updated_at before update on public.jobs for each row execute function public.set_updated_at();

-- RESTRICT prevents deleting a job from erasing its event history.
create table public.job_events (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.jobs(id) on delete restrict,
  severity text not null default 'info' check (severity in ('info','warning','error','critical')),
  step text not null, message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index job_events_job_created_idx on public.job_events(job_id, created_at);

-- Every audit row is explicitly scoped to its owner. Server inserts must
-- supply owner_id because auth.uid() is null for service-role-only requests.
create table public.audit_events (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete restrict,
  actor text not null default 'owner', action text not null,
  entity_type text, entity_id text,
  severity text not null default 'info' check (severity in ('info','warning','error','critical')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_events_owner_created_idx on public.audit_events(owner_id, created_at desc);
create index audit_events_entity_idx on public.audit_events(entity_type, entity_id);

-- Server-created rows must set owner_id explicitly when using service_role.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  severity text not null default 'info' check (severity in ('info','warning','error','critical')),
  title text not null, body text, link text, read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_unread_idx on public.notifications(owner_id, created_at desc) where read_at is null;

-- Metadata only. Credentials belong in Edge Function secrets. Server-created
-- rows must set owner_id explicitly when using service_role.
create table public.integration_configs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider text not null check (provider in ('meta','google_drive','gemini','groq')),
  display_name text not null,
  status text not null default 'not_configured' check (status in ('not_configured','connected','degraded','disconnected','error')),
  config jsonb not null default '{}'::jsonb,
  last_validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, provider)
);
create trigger integration_configs_set_updated_at before update on public.integration_configs for each row execute function public.set_updated_at();

alter table public.jobs enable row level security;
alter table public.job_events enable row level security;
alter table public.audit_events enable row level security;
alter table public.notifications enable row level security;
alter table public.integration_configs enable row level security;

-- Explicit browser privileges: read-only operational data, except marking a
-- notification read. Integration config JSON is intentionally not browser-readable.
revoke all on public.jobs, public.job_events, public.audit_events, public.notifications, public.integration_configs
  from anon, authenticated, service_role;

grant select on public.jobs, public.job_events, public.audit_events, public.notifications to authenticated;
grant select (id, provider, display_name, status, last_validated_at, created_at, updated_at)
  on public.integration_configs to authenticated;
grant update(read_at) on public.notifications to authenticated;

-- Trusted Edge Functions use service_role, which bypasses RLS but still needs
-- explicit SQL privileges. Keep event/audit history append-only at the grant layer.
grant select, insert, update on public.jobs to service_role;
grant select, insert on public.job_events, public.audit_events to service_role;
grant select, insert, update on public.notifications to service_role;
grant select, insert, update, delete on public.integration_configs to service_role;
grant usage, select on all sequences in schema public to service_role;

create policy jobs_owner_select on public.jobs for select to authenticated using (owner_id = auth.uid());
create policy job_events_owner_select on public.job_events for select to authenticated using (
  exists (select 1 from public.jobs j where j.id = job_events.job_id and j.owner_id = auth.uid())
);
create policy audit_events_owner_select on public.audit_events for select to authenticated using (owner_id = auth.uid());
create policy notifications_owner_select on public.notifications for select to authenticated using (owner_id = auth.uid());
create policy notifications_owner_mark_read on public.notifications for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy integration_configs_owner_select on public.integration_configs for select to authenticated using (owner_id = auth.uid());

-- service_role is the only application writer for operational records.
