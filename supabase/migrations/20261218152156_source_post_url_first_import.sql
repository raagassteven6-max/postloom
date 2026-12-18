-- Allow a source URL to be captured before a listing draft exists.
-- Required for the URL-first import workflow.
begin;
alter table public.source_posts alter column listing_id drop not null;
create unique index if not exists source_posts_owner_platform_url_uidx on public.source_posts(owner_id, platform, source_url);
commit;
