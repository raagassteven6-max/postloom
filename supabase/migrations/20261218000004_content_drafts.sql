-- Minimal owner-scoped platform content drafts.
-- Drafts are prepared here; this migration adds no publishing or scheduling behavior.
begin;

create table public.content_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  listing_id uuid not null,
  platform text not null default 'facebook'
    check (platform in ('facebook','instagram')),
  title text not null check (length(btrim(title)) > 0),
  caption text not null default '' check (length(caption) <= 10000),
  status text not null default 'draft'
    check (status in ('draft','in_review','approved','archived')),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint content_drafts_listing_owner_fk
    foreign key (listing_id, owner_id)
    references public.listings (id, owner_id) on delete restrict,
  constraint content_drafts_approval_state_check
    check ((status = 'approved' and approved_at is not null) or (status <> 'approved' and approved_at is null)),
  constraint content_drafts_id_owner_unique unique (id, owner_id)
);

create index content_drafts_owner_updated_idx
  on public.content_drafts (owner_id, updated_at desc);
create index content_drafts_listing_idx
  on public.content_drafts (listing_id, owner_id, platform);

create trigger content_drafts_set_updated_at
before update on public.content_drafts
for each row execute function private.set_updated_at();

revoke all on table public.content_drafts from anon, authenticated, service_role;
grant select, insert, update, delete on table public.content_drafts to authenticated;
alter table public.content_drafts enable row level security;

create policy content_drafts_owner_all on public.content_drafts
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

commit;
