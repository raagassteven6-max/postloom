-- Structural post-migration checks for 20261218000001_initial_listings.sql.
-- Run only against a disposable local Supabase database after applying migrations.
-- This does not replace owner/stranger behavioral tests described below.

do $$
declare
  v_table text;
  v_rel regclass;
  v_policy_count integer;
begin
  foreach v_table in array array['listings','source_posts','media_assets'] loop
    v_rel := to_regclass('public.' || v_table);
    if v_rel is null then
      raise exception 'Missing table public.%', v_table;
    end if;
    if not (select relrowsecurity from pg_class where oid = v_rel) then
      raise exception 'RLS is not enabled on public.%', v_table;
    end if;
    select count(*) into v_policy_count
    from pg_policies
    where schemaname = 'public'
      and tablename = v_table
      and policyname = v_table || '_owner_all'
      and roles = array['authenticated']::name[];
    if v_policy_count <> 1 then
      raise exception 'Expected one authenticated owner policy on public.%', v_table;
    end if;
    if has_table_privilege('anon', v_rel, 'select') then
      raise exception 'anon unexpectedly has SELECT on public.%', v_table;
    end if;
    if not has_table_privilege('authenticated', v_rel, 'select') then
      raise exception 'authenticated lacks SELECT on public.%', v_table;
    end if;
  end loop;

  if to_regclass('public.app_owner') is null then
    raise exception 'Missing public.app_owner';
  end if;
  if has_table_privilege('authenticated', 'public.app_owner', 'select')
     or has_table_privilege('anon', 'public.app_owner', 'select') then
    raise exception 'app_owner must not be directly readable through API roles';
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.source_posts'::regclass
      and conname = 'source_posts_listing_owner_fk'
  ) then
    raise exception 'Missing composite listing/owner foreign key';
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.media_assets'::regclass
      and conname = 'media_assets_source_owner_fk'
  ) then
    raise exception 'Missing composite source/owner foreign key';
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.media_assets'::regclass
      and conname = 'media_assets_location_required'
  ) then
    raise exception 'Missing media location integrity check';
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.source_posts'::regclass
      and conname = 'source_posts_source_url_check'
      and pg_get_constraintdef(oid) like '%http%'
  ) then
    raise exception 'Source URL must be constrained to HTTP(S) after migration 0002';
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.media_assets'::regclass
      and conname = 'media_assets_location_required'
      and pg_get_constraintdef(oid) like '%http%'
  ) then
    raise exception 'External media URL must be constrained to HTTP(S) after migration 0002';
  end if;
end;
$;

-- Behavioral RLS test procedure (use two real local Auth users):
-- 1. Insert exactly one user into public.app_owner as the postgres/admin role.
-- 2. Sign in as that owner and verify SELECT/INSERT/UPDATE/DELETE work.
-- 3. Sign in as a second Auth user and verify all three domain tables return
--    zero owner rows and reject INSERT/UPDATE/DELETE (42501/RLS violation).
-- 4. As the owner, attempt to attach a source_posts or media_assets row to a
--    listing owned by the second user; the composite FK must reject it.
-- 5. Verify anon cannot SELECT any domain table.
-- Do not use a service_role client for these checks: it bypasses RLS.
