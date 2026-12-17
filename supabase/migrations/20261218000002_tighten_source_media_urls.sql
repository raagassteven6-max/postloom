-- Postloom follow-up migration: require web URLs for external source/media references.
-- The initial migration is already recorded in the hosted migration history.
-- This follow-up is committed for review only and has NOT been applied remotely.

begin;

alter table public.source_posts
  drop constraint source_posts_source_url_check;

alter table public.source_posts
  add constraint source_posts_source_url_check
  check (source_url ~ '^https?://[^[:space:]]+$');

alter table public.media_assets
  drop constraint media_assets_location_required;

alter table public.media_assets
  add constraint media_assets_location_required
  check (
    (storage_path is not null and length(btrim(storage_path)) > 0 and external_url is null)
    or
    (external_url is not null and external_url ~ '^https?://[^[:space:]]+$' and storage_path is null)
  );

commit;
