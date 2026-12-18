-- Postloom owner/stranger behavioral RLS regression test.
-- Run with psql against a disposable Supabase-compatible database AFTER migrations:
--   psql "$DATABASE_URL" -v owner_user_id='<UUID>' -v stranger_user_id='<UUID>' -f supabase/tests/20261218000002_owner_rls_behavior.sql
-- Preconditions:
--   * owner_user_id and stranger_user_id are existing auth.users.id values.
--   * public.app_owner contains exactly one row for owner_user_id.
--   * The connected role can SET ROLE authenticated/anon and can create test fixtures.
-- The transaction is rolled back; no persistent fixture rows remain.

\set ON_ERROR_STOP on
begin;
select set_config('postloom.test.owner_id', :'owner_user_id', true);
select set_config('postloom.test.stranger_id', :'stranger_user_id', true);

do $$
begin
  if current_setting('postloom.test.owner_id')::uuid = current_setting('postloom.test.stranger_id')::uuid then
    raise exception 'Owner and stranger test identities must differ';
  end if;
  if not exists (select 1 from auth.users where id = current_setting('postloom.test.owner_id')::uuid) then
    raise exception 'owner_user_id is not present in auth.users';
  end if;
  if not exists (select 1 from auth.users where id = current_setting('postloom.test.stranger_id')::uuid) then
    raise exception 'stranger_user_id is not present in auth.users';
  end if;
  if not exists (select 1 from public.app_owner where singleton and user_id = current_setting('postloom.test.owner_id')::uuid) then
    raise exception 'app_owner must be configured to owner_user_id before this test';
  end if;
  if has_table_privilege('anon','public.listings','select')
     or has_table_privilege('anon','public.source_posts','select')
     or has_table_privilege('anon','public.media_assets','select') then
    raise exception 'anon unexpectedly has SELECT on a domain table';
  end if;
  if has_table_privilege('authenticated','public.app_owner','select') then
    raise exception 'authenticated can directly read app_owner';
  end if;
end\n$$;

-- A privileged fixture represents a row owned by the stranger; the owner must
-- not be able to attach source/media records to it through composite FKs.
insert into public.listings(id,owner_id,title)
values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeef', current_setting('postloom.test.stranger_id')::uuid, 'Stranger-owned FK fixture');

-- Anon must be denied at the SQL privilege layer, before RLS.
set local role anon;
do $$
begin
  begin
    perform 1 from public.listings;
    raise exception 'anon SELECT unexpectedly succeeded';
  exception when insufficient_privilege then
    null;
  end;
end\n$$;
reset role;

-- Owner can read and create domain data.
set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('postloom.test.owner_id'), true);
do $$
begin
  if not public.is_current_app_owner() then
    raise exception 'Owner RPC did not recognize configured owner';
  end if;
  insert into public.listings(id,title)
  values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1','RLS test listing');
  if not exists (select 1 from public.listings where id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1') then
    raise exception 'Owner cannot read own listing';
  end if;
  insert into public.source_posts(listing_id,source_url)
  values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1','https://example.invalid/post');
  insert into public.media_assets(listing_id,media_type,external_url)
  values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1','image','https://example.invalid/image.jpg');
  if exists (select 1 from public.source_posts where listing_id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeef') then
    raise exception 'Owner sees a source post linked to stranger listing';
  end if;
  begin
    insert into public.source_posts(listing_id,source_url)
    values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeef','https://example.invalid/cross-owner');
    raise exception 'Cross-owner source/listing reference unexpectedly succeeded';
  exception when foreign_key_violation then
    null;
  end;
end
$$;

-- Stranger sees no owner rows and cannot create or alter owner data.
select set_config('request.jwt.claim.sub', current_setting('postloom.test.stranger_id'), true);
do $$
begin
  if public.is_current_app_owner() then
    raise exception 'Stranger incorrectly passed owner RPC';
  end if;
  if exists (select 1 from public.listings where id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1')
     or exists (select 1 from public.source_posts where source_url='https://example.invalid/post')
     or exists (select 1 from public.media_assets where external_url='https://example.invalid/image.jpg') then
    raise exception 'Stranger can read owner domain rows';
  end if;
  begin
    insert into public.listings(id,title)
    values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2','Forbidden stranger listing');
    raise exception 'Stranger INSERT unexpectedly succeeded';
  exception when insufficient_privilege then
    null; -- Expected SQLSTATE 42501 from RLS WITH CHECK.
  end;
  begin
    update public.listings set title='Tampered' where id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1';
    if found then
      raise exception 'Stranger UPDATE unexpectedly changed an owner row';
    end if;
  end;
end
$$;

reset role;
rollback;
