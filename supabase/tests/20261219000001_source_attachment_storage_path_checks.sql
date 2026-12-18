-- Local worker attachment paths remain protected by existing owner RLS.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);
select has_column('public', 'source_import_attachments', 'storage_path', 'attachments persist private storage object paths');
select ok((select relrowsecurity from pg_class where oid='public.source_import_attachments'::regclass), 'attachment manifest retains RLS');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='source_import_attachments' and policyname='source_import_attachments_owner_all'), 'attachment manifest retains owner-only policy');
select ok(exists(select 1 from pg_indexes where schemaname='public' and tablename='source_import_attachments' and indexname='source_import_attachments_saved_idx'), 'saved unattached media can be linked efficiently');
select ok(exists(select 1 from pg_constraint where conrelid='public.source_import_attachments'::regclass and conname='source_import_attachments_saved_path_check'), 'saved attachments require a storage object path');
select * from finish();
rollback;
