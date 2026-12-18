-- Content draft table structure and owner isolation.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

select ok(to_regclass('public.content_drafts') is not null, 'content_drafts table exists');
select ok((select relrowsecurity from pg_class where oid='public.content_drafts'::regclass), 'content_drafts has RLS enabled');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='content_drafts' and policyname='content_drafts_owner_all' and roles=array['authenticated']::name[]), 'content_drafts has authenticated owner policy');
select ok(not has_table_privilege('anon','public.content_drafts','select'), 'anon cannot read content drafts');
select ok(has_table_privilege('authenticated','public.content_drafts','select'), 'authenticated role has RLS-filtered draft read privilege');
select ok(exists(select 1 from pg_constraint where conrelid='public.content_drafts'::regclass and conname='content_drafts_listing_owner_fk'), 'draft is constrained to a listing owned by the same user');
select ok(exists(select 1 from pg_constraint where conrelid='public.content_drafts'::regclass and conname='content_drafts_approval_state_check'), 'approval timestamp must match approved status');
select ok(exists(select 1 from pg_constraint where conrelid='public.content_drafts'::regclass and conname='content_drafts_status_check'), 'draft status is constrained to supported workflow states');

select * from finish();
rollback;
