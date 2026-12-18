-- Source Post Importer foundation. Direct Meta retrieval remains disabled until
-- an authorized OAuth integration with approved permissions is configured.
begin;
alter table public.source_posts
  add column if not exists import_status text not null default 'not_started'
    check (import_status in ('not_started','awaiting_authorization','awaiting_review','partial','completed','failed')),
  add column if not exists original_caption text,
  add column if not exists extracted_fields jsonb not null default '{}'::jsonb
    check (jsonb_typeof(extracted_fields) = 'object'),
  add column if not exists import_error text,
  add column if not exists last_imported_at timestamptz;
create index if not exists source_posts_owner_import_status_idx
  on public.source_posts(owner_id, import_status, updated_at desc);
create table public.source_import_attachments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  source_post_id uuid not null,
  attachment_ref text not null,
  media_type text not null check (media_type in ('image','video','unknown')),
  status text not null default 'discovered'
    check (status in ('discovered','queued','downloading','saved','unavailable','failed','skipped')),
  media_asset_id uuid references public.media_assets(id) on delete set null,
  file_name text, mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  checksum_sha256 text check (checksum_sha256 is null or checksum_sha256 ~ '^[0-9a-f]{64}$'),
  error_message text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint source_import_attachments_source_owner_fk
    foreign key (source_post_id, owner_id)
    references public.source_posts(id, owner_id) on delete cascade,
  constraint source_import_attachments_unique_ref unique (source_post_id, attachment_ref)
);
create index source_import_attachments_owner_source_idx
  on public.source_import_attachments(owner_id, source_post_id, created_at);
create trigger source_import_attachments_set_updated_at
  before update on public.source_import_attachments
  for each row execute function public.set_updated_at();
alter table public.source_import_attachments enable row level security;
revoke all on public.source_import_attachments from anon, authenticated, service_role;
grant select, insert, update, delete on public.source_import_attachments to authenticated;
create policy source_import_attachments_owner_all
  on public.source_import_attachments for all to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_app_owner()))
  with check (owner_id = (select auth.uid()) and (select private.is_app_owner()));
commit;
