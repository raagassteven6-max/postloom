-- Store paths for locally scraped, owner-authorized source attachments.
begin;
alter table public.source_import_attachments
  add column if not exists storage_path text;

alter table public.source_import_attachments
  add constraint source_import_attachments_saved_path_check
  check (status <> 'saved' or storage_path is not null);
create index if not exists source_import_attachments_saved_idx
  on public.source_import_attachments(owner_id, source_post_id)
  where status = 'saved' and media_asset_id is null;
commit;
