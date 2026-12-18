-- First-party private media storage and draft-to-asset associations.
-- Existing external_url assets remain valid and unchanged.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'postloom-media',
  'postloom-media',
  false,
  104857600,
  array[
    'image/jpeg','image/png','image/webp','image/gif','image/heic',
    'video/mp4','video/quicktime','video/webm'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy postloom_media_owner_select
on storage.objects for select to authenticated
using (
  bucket_id = 'postloom-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_app_owner())
);

create policy postloom_media_owner_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'postloom-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_app_owner())
);

create policy postloom_media_owner_update
on storage.objects for update to authenticated
using (
  bucket_id = 'postloom-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_app_owner())
)
with check (
  bucket_id = 'postloom-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_app_owner())
);

create policy postloom_media_owner_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'postloom-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_app_owner())
);

alter table public.content_drafts
  add constraint content_drafts_id_owner_listing_unique unique (id, owner_id, listing_id);
alter table public.media_assets
  add constraint media_assets_id_owner_listing_unique unique (id, owner_id, listing_id);

create table public.content_draft_media (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  listing_id uuid not null,
  draft_id uuid not null,
  media_asset_id uuid not null,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  constraint content_draft_media_draft_fk
    foreign key (draft_id, owner_id, listing_id)
    references public.content_drafts (id, owner_id, listing_id) on delete cascade,
  constraint content_draft_media_asset_fk
    foreign key (media_asset_id, owner_id, listing_id)
    references public.media_assets (id, owner_id, listing_id) on delete cascade,
  constraint content_draft_media_unique unique (draft_id, media_asset_id)
);

create index content_draft_media_owner_listing_idx
  on public.content_draft_media (owner_id, listing_id, draft_id, sort_order);

revoke all on table public.content_draft_media from anon, authenticated, service_role;
grant select, insert, update, delete on table public.content_draft_media to authenticated;
alter table public.content_draft_media enable row level security;

create policy content_draft_media_owner_all on public.content_draft_media
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));

commit;
