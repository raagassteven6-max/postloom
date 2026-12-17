-- Expose a minimal owner-status RPC for the authenticated application shell.
-- The app_owner table itself remains inaccessible to browser roles.
begin;

create or replace function public.is_current_app_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.app_owner ao
    where ao.singleton = true
      and ao.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_current_app_owner() from public, anon;
grant execute on function public.is_current_app_owner() to authenticated;

commit;
