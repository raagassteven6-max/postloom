-- Postloom initial domain foundation
-- Date: 2026-12-18
-- Scope: singleton owner lock + property listing intake, source provenance,
-- and media references. No publishing, queue, AI, analytics, or inquiry tables.
--
-- Apply only after reviewing docs/DATABASE_DESIGN_DECISION.md and testing
-- against a disposable local Supabase instance. This file has NOT been applied
-- to the hosted Postloom project.

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;
grant usage on schema private to authenticated;

create table public.app_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.app_owner enable row level security;
revoke all on table public.app_owner from anon, authenticated, service_role;

create function private.is_app_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.app_owner ao
    where ao.singleton = true
      and ao.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_app_owner() from public, anon, authenticated, service_role;
grant execute on function private.is_app_owner() to authenticated;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public;

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users(id) on delete restrict,
  internal_reference text,
  title text not null check (length(btrim(title)) > 0),
  property_type text not null default 'unknown'
    check (property_type in ('house','condominium','townhouse','lot','commercial','industrial','other','unknown')),
  transaction_type text not null default 'unknown'
    check (transaction_type in ('sale','rent','lease','other','unknown')),
  workflow_status text not null default 'new'
    check (workflow_status in ('new','reviewing','ready','archived')),
  availability_status text not null default 'unknown'
    check (availability_status in ('available','reserved','sold','rented','unavailable','unknown')),
  price_amount numeric(14,2) check (price_amount is null or price_amount >= 0),
  currency_code text not null default 'PHP'
    check (currency_code ~ '^[A-Z]{3}$'),
  address_text text,
  city text,
  province text,
  region text,
  country_code text not null default 'PH'
    check (country_code ~ '^[A-Z]{2}$'),
  bedrooms numeric(5,1) check (bedrooms is null or bedrooms >= 0),
  bathrooms numeric(5,1) check (bathrooms is null or bathrooms >= 0),
  floor_area_sqm numeric(12,2) check (floor_area_sqm is null or floor_area_sqm >= 0),
  lot_area_sqm numeric(12,2) check (lot_area_sqm is null or lot_area_sqm >= 0),
  description text,
  features jsonb not null default '{}'::jsonb
    check (jsonb_typeof(features) = 'object'),
  source_last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint listings_id_owner_unique unique (id, owner_id)
);

create index listings_owner_updated_idx
  on public.listings (owner_id, updated_at desc);
create index listings_owner_workflow_idx
  on public.listings (owner_id, workflow_status, updated_at desc);

create trigger listings_set_updated_at
before update on public.listings
for each row execute function private.set_updated_at();

create table public.source_posts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users(id) on delete restrict,
  listing_id uuid not null,
  platform text not null default 'facebook'
    check (platform in ('facebook','instagram','website','other')),
  source_url text not null check (source_url ~ '^https?://[^[:space:]]+
  external_post_id text,
  source_author_name text,
  source_author_id text,
  source_published_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  permission_status text not null default 'unknown'
    check (permission_status in ('unknown','permitted','restricted','not_permitted')),
  permission_notes text,
  source_snapshot jsonb not null default '{}'::jsonb
    check (jsonb_typeof(source_snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint source_posts_listing_owner_fk
    foreign key (listing_id, owner_id)
    references public.listings (id, owner_id) on delete restrict,
  constraint source_posts_id_owner_unique unique (id, owner_id)
);

create unique index source_posts_owner_platform_url_uidx
  on public.source_posts (owner_id, platform, source_url);
create unique index source_posts_external_id_uidx
  on public.source_posts (owner_id, platform, external_post_id)
  where external_post_id is not null;
create index source_posts_listing_idx
  on public.source_posts (listing_id, owner_id);
create trigger source_posts_set_updated_at
before update on public.source_posts
for each row execute function private.set_updated_at();

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users(id) on delete restrict,
  listing_id uuid not null,
  source_post_id uuid,
  origin_type text not null default 'supplied'
    check (origin_type in ('original','supplied','generated','other')),
  media_type text not null
    check (media_type in ('image','video','document','other')),
  storage_path text,
  external_url text,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  checksum_sha256 text check (checksum_sha256 is null or checksum_sha256 ~ '^[0-9a-f]{64}$'),
  rights_status text not null default 'unknown'
    check (rights_status in ('unknown','permitted','restricted','not_permitted')),
  attribution_text text,
  captured_at timestamptz,
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_assets_location_required
    check (
      (storage_path is not null and length(btrim(storage_path)) > 0 and external_url is null)
      or
      (external_url is not null and external_url ~ '^https?://[^[:space:]]+)
    ),
  constraint media_assets_listing_owner_fk
    foreign key (listing_id, owner_id)
    references public.listings (id, owner_id) on delete restrict,
  constraint media_assets_source_owner_fk
    foreign key (source_post_id, owner_id)
    references public.source_posts (id, owner_id) on delete restrict
);

create index media_assets_listing_idx
  on public.media_assets (listing_id, owner_id);
create index media_assets_source_post_idx
  on public.media_assets (source_post_id, owner_id)
  where source_post_id is not null;
create trigger media_assets_set_updated_at
before update on public.media_assets
for each row execute function private.set_updated_at();

-- Explicit API grants and owner-only row policies. No anon access.
revoke all on table public.listings, public.source_posts, public.media_assets
  from anon, authenticated, service_role;
grant select, insert, update, delete
  on table public.listings, public.source_posts, public.media_assets
  to authenticated;

alter table public.listings enable row level security;
alter table public.source_posts enable row level security;
alter table public.media_assets enable row level security;

create policy listings_owner_all on public.listings
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

create policy source_posts_owner_all on public.source_posts
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

create policy media_assets_owner_all on public.media_assets
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

commit;

-- After applying in a controlled environment, register exactly one owner
-- through the SQL Editor as a trusted project administrator:
-- insert into public.app_owner (singleton, user_id)
-- select true, id from auth.users where email = 'OWNER_EMAIL'
-- on conflict (singleton) do nothing;
-- Then verify the row's user_id manually. Do not expose app_owner to the Data API.
),
  external_post_id text,
  source_author_name text,
  source_author_id text,
  source_published_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  permission_status text not null default 'unknown'
    check (permission_status in ('unknown','permitted','restricted','not_permitted')),
  permission_notes text,
  source_snapshot jsonb not null default '{}'::jsonb
    check (jsonb_typeof(source_snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint source_posts_listing_owner_fk
    foreign key (listing_id, owner_id)
    references public.listings (id, owner_id) on delete restrict,
  constraint source_posts_id_owner_unique unique (id, owner_id)
);

create unique index source_posts_owner_platform_url_uidx
  on public.source_posts (owner_id, platform, source_url);
create unique index source_posts_external_id_uidx
  on public.source_posts (owner_id, platform, external_post_id)
  where external_post_id is not null;
create index source_posts_listing_idx
  on public.source_posts (listing_id, owner_id);
create trigger source_posts_set_updated_at
before update on public.source_posts
for each row execute function private.set_updated_at();

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users(id) on delete restrict,
  listing_id uuid not null,
  source_post_id uuid,
  origin_type text not null default 'supplied'
    check (origin_type in ('original','supplied','generated','other')),
  media_type text not null
    check (media_type in ('image','video','document','other')),
  storage_path text,
  external_url text,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  checksum_sha256 text check (checksum_sha256 is null or checksum_sha256 ~ '^[0-9a-f]{64}$'),
  rights_status text not null default 'unknown'
    check (rights_status in ('unknown','permitted','restricted','not_permitted')),
  attribution_text text,
  captured_at timestamptz,
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_assets_location_required
    check (
      (storage_path is not null and length(btrim(storage_path)) > 0 and external_url is null)
      or
      (external_url is not null and length(btrim(external_url)) > 0 and storage_path is null)
    ),
  constraint media_assets_listing_owner_fk
    foreign key (listing_id, owner_id)
    references public.listings (id, owner_id) on delete restrict,
  constraint media_assets_source_owner_fk
    foreign key (source_post_id, owner_id)
    references public.source_posts (id, owner_id) on delete restrict
);

create index media_assets_listing_idx
  on public.media_assets (listing_id, owner_id);
create index media_assets_source_post_idx
  on public.media_assets (source_post_id, owner_id)
  where source_post_id is not null;
create trigger media_assets_set_updated_at
before update on public.media_assets
for each row execute function private.set_updated_at();

-- Explicit API grants and owner-only row policies. No anon access.
revoke all on table public.listings, public.source_posts, public.media_assets
  from anon, authenticated, service_role;
grant select, insert, update, delete
  on table public.listings, public.source_posts, public.media_assets
  to authenticated;

alter table public.listings enable row level security;
alter table public.source_posts enable row level security;
alter table public.media_assets enable row level security;

create policy listings_owner_all on public.listings
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

create policy source_posts_owner_all on public.source_posts
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

create policy media_assets_owner_all on public.media_assets
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

commit;

-- After applying in a controlled environment, register exactly one owner
-- through the SQL Editor as a trusted project administrator:
-- insert into public.app_owner (singleton, user_id)
-- select true, id from auth.users where email = 'OWNER_EMAIL'
-- on conflict (singleton) do nothing;
-- Then verify the row's user_id manually. Do not expose app_owner to the Data API.
 and storage_path is null)
    ),
  constraint media_assets_listing_owner_fk
    foreign key (listing_id, owner_id)
    references public.listings (id, owner_id) on delete restrict,
  constraint media_assets_source_owner_fk
    foreign key (source_post_id, owner_id)
    references public.source_posts (id, owner_id) on delete restrict
);

create index media_assets_listing_idx
  on public.media_assets (listing_id, owner_id);
create index media_assets_source_post_idx
  on public.media_assets (source_post_id, owner_id)
  where source_post_id is not null;
create trigger media_assets_set_updated_at
before update on public.media_assets
for each row execute function private.set_updated_at();

-- Explicit API grants and owner-only row policies. No anon access.
revoke all on table public.listings, public.source_posts, public.media_assets
  from anon, authenticated, service_role;
grant select, insert, update, delete
  on table public.listings, public.source_posts, public.media_assets
  to authenticated;

alter table public.listings enable row level security;
alter table public.source_posts enable row level security;
alter table public.media_assets enable row level security;

create policy listings_owner_all on public.listings
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

create policy source_posts_owner_all on public.source_posts
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

create policy media_assets_owner_all on public.media_assets
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

commit;

-- After applying in a controlled environment, register exactly one owner
-- through the SQL Editor as a trusted project administrator:
-- insert into public.app_owner (singleton, user_id)
-- select true, id from auth.users where email = 'OWNER_EMAIL'
-- on conflict (singleton) do nothing;
-- Then verify the row's user_id manually. Do not expose app_owner to the Data API.
),
  external_post_id text,
  source_author_name text,
  source_author_id text,
  source_published_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  permission_status text not null default 'unknown'
    check (permission_status in ('unknown','permitted','restricted','not_permitted')),
  permission_notes text,
  source_snapshot jsonb not null default '{}'::jsonb
    check (jsonb_typeof(source_snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint source_posts_listing_owner_fk
    foreign key (listing_id, owner_id)
    references public.listings (id, owner_id) on delete restrict,
  constraint source_posts_id_owner_unique unique (id, owner_id)
);

create unique index source_posts_owner_platform_url_uidx
  on public.source_posts (owner_id, platform, source_url);
create unique index source_posts_external_id_uidx
  on public.source_posts (owner_id, platform, external_post_id)
  where external_post_id is not null;
create index source_posts_listing_idx
  on public.source_posts (listing_id, owner_id);
create trigger source_posts_set_updated_at
before update on public.source_posts
for each row execute function private.set_updated_at();

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users(id) on delete restrict,
  listing_id uuid not null,
  source_post_id uuid,
  origin_type text not null default 'supplied'
    check (origin_type in ('original','supplied','generated','other')),
  media_type text not null
    check (media_type in ('image','video','document','other')),
  storage_path text,
  external_url text,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  checksum_sha256 text check (checksum_sha256 is null or checksum_sha256 ~ '^[0-9a-f]{64}$'),
  rights_status text not null default 'unknown'
    check (rights_status in ('unknown','permitted','restricted','not_permitted')),
  attribution_text text,
  captured_at timestamptz,
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_assets_location_required
    check (
      (storage_path is not null and length(btrim(storage_path)) > 0 and external_url is null)
      or
      (external_url is not null and length(btrim(external_url)) > 0 and storage_path is null)
    ),
  constraint media_assets_listing_owner_fk
    foreign key (listing_id, owner_id)
    references public.listings (id, owner_id) on delete restrict,
  constraint media_assets_source_owner_fk
    foreign key (source_post_id, owner_id)
    references public.source_posts (id, owner_id) on delete restrict
);

create index media_assets_listing_idx
  on public.media_assets (listing_id, owner_id);
create index media_assets_source_post_idx
  on public.media_assets (source_post_id, owner_id)
  where source_post_id is not null;
create trigger media_assets_set_updated_at
before update on public.media_assets
for each row execute function private.set_updated_at();

-- Explicit API grants and owner-only row policies. No anon access.
revoke all on table public.listings, public.source_posts, public.media_assets
  from anon, authenticated, service_role;
grant select, insert, update, delete
  on table public.listings, public.source_posts, public.media_assets
  to authenticated;

alter table public.listings enable row level security;
alter table public.source_posts enable row level security;
alter table public.media_assets enable row level security;

create policy listings_owner_all on public.listings
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

create policy source_posts_owner_all on public.source_posts
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

create policy media_assets_owner_all on public.media_assets
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

commit;

-- After applying in a controlled environment, register exactly one owner
-- through the SQL Editor as a trusted project administrator:
-- insert into public.app_owner (singleton, user_id)
-- select true, id from auth.users where email = 'OWNER_EMAIL'
-- on conflict (singleton) do nothing;
-- Then verify the row's user_id manually. Do not expose app_owner to the Data API.
