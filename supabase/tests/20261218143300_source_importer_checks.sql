-- Source importer schema, owner isolation, and non-durable URL manifest checks.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);
select ok(exists(select 1 from information_schema.columns where table_schema='public' and table_name='source_posts' and column_name='original_caption'), 'source posts retain original caption');
select ok(exists(select 1 from information_schema.columns where table_schema='public' and table_name='source_posts' and column_name='import_status'), 'source posts expose import status');
select ok(exists(select 1 from information_schema.columns where table_schema='public' and table_name='source_posts' and column_name='extracted_fields'), 'source posts store explicit extracted hints');
select ok((select relrowsecurity from pg_class where oid='public.source_import_attachments'::regclass), 'attachment manifest has RLS enabled');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='source_import_attachments' and policyname='source_import_attachments_owner_all'), 'attachment manifest is owner scoped');
select ok(exists(select 1 from pg_constraint where conrelid='public.source_import_attachments'::regclass and conname='source_import_attachments_unique_ref'), 'attachment references are idempotent per source');
select ok(exists(select 1 from pg_constraint where conrelid='public.source_import_attachments'::regclass and conname='source_import_attachments_source_owner_fk'), 'attachment rows must match source owner');
select * from finish();
rollback;
