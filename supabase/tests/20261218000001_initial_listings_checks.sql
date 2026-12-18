-- pgTAP structural/security checks after the complete migration chain.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

select ok(to_regclass('public.app_owner') is not null, 'app_owner table exists');
select ok(to_regclass('public.listings') is not null, 'listings table exists');
select ok(to_regclass('public.source_posts') is not null, 'source_posts table exists');
select ok(to_regclass('public.media_assets') is not null, 'media_assets table exists');

select ok((select relrowsecurity from pg_class where oid='public.listings'::regclass), 'listings has RLS enabled');
select ok((select relrowsecurity from pg_class where oid='public.source_posts'::regclass), 'source_posts has RLS enabled');
select ok((select relrowsecurity from pg_class where oid='public.media_assets'::regclass), 'media_assets has RLS enabled');

select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='listings' and policyname='listings_owner_all' and roles=array['authenticated']::name[]), 'listings has its authenticated owner policy');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='source_posts' and policyname='source_posts_owner_all' and roles=array['authenticated']::name[]), 'source_posts has its authenticated owner policy');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='media_assets' and policyname='media_assets_owner_all' and roles=array['authenticated']::name[]), 'media_assets has its authenticated owner policy');

select ok(not has_table_privilege('anon','public.listings','select'), 'anon cannot SELECT listings');
select ok(not has_table_privilege('anon','public.source_posts','select'), 'anon cannot SELECT source_posts');
select ok(not has_table_privilege('anon','public.media_assets','select'), 'anon cannot SELECT media_assets');
select ok(has_table_privilege('authenticated','public.listings','select'), 'authenticated has the table privilege needed for RLS-filtered listing reads');

select ok(not has_table_privilege('authenticated','public.app_owner','select'), 'authenticated cannot directly read app_owner');
select ok(not has_table_privilege('anon','public.app_owner','select'), 'anon cannot directly read app_owner');

select ok(exists(select 1 from pg_constraint where conrelid='public.source_posts'::regclass and conname='source_posts_listing_owner_fk'), 'source_posts enforces composite listing/owner FK');
select ok(exists(select 1 from pg_constraint where conrelid='public.media_assets'::regclass and conname='media_assets_source_owner_fk'), 'media_assets enforces composite source/owner FK');
select ok(exists(select 1 from pg_constraint where conrelid='public.source_posts'::regclass and conname='source_posts_source_url_check' and pg_get_constraintdef(oid) like '%http%'), 'source URL constraint requires HTTP(S)');
select ok(exists(select 1 from pg_constraint where conrelid='public.media_assets'::regclass and conname='media_assets_location_required' and pg_get_constraintdef(oid) like '%http%'), 'external media URL constraint requires HTTP(S)');

select * from finish();
rollback;
