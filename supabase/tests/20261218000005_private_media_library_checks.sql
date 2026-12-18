-- Private media bucket, object ownership, and draft/asset relationship checks.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

select ok(exists(select 1 from storage.buckets where id='postloom-media' and public=false), 'Postloom media bucket exists and is private');
select ok((select file_size_limit=104857600 from storage.buckets where id='postloom-media'), 'media bucket has a 100 MiB file limit');
select ok((select relrowsecurity from pg_class where oid='public.content_draft_media'::regclass), 'draft media join table has RLS enabled');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='content_draft_media' and policyname='content_draft_media_owner_all'), 'draft media has owner-only RLS policy');
select ok(exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='postloom_media_owner_select'), 'storage objects have owner-only select policy');
select ok(exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='postloom_media_owner_insert'), 'storage objects have owner-only insert policy');
select ok(exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='postloom_media_owner_delete'), 'storage objects have owner-only delete policy');
select ok(exists(select 1 from pg_constraint where conrelid='public.content_draft_media'::regclass and conname='content_draft_media_draft_fk'), 'selected media must belong to the draft listing and owner');
select ok(exists(select 1 from pg_constraint where conrelid='public.content_draft_media'::regclass and conname='content_draft_media_asset_fk'), 'selected media asset must belong to the same listing and owner');

select * from finish();
rollback;
