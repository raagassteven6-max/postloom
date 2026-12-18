-- Database-level owner isolation tests using Supabase's real auth.uid().
-- Actual Auth account creation/sign-in and REST API authorization are tested by
-- scripts/test-local-auth.mjs against the local GoTrue/PostgREST services.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
 ('11111111-1111-4111-8111-111111111111','authenticated','authenticated','pgtap-owner@postloom.invalid','',now(),'{}'::jsonb,'{}'::jsonb),
 ('22222222-2222-4222-8222-222222222222','authenticated','authenticated','pgtap-stranger@postloom.invalid','',now(),'{}'::jsonb,'{}'::jsonb);

insert into public.app_owner(singleton,user_id) values (true,'11111111-1111-4111-8111-111111111111');

-- Seed a listing for each identity as the database administrator.
insert into public.listings(id,owner_id,title)
values
 ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1','11111111-1111-4111-8111-111111111111','Owner fixture'),
 ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeef','22222222-2222-4222-8222-222222222222','Stranger fixture');

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

select ok(public.is_current_app_owner(), 'configured owner passes owner RPC');
select is((select count(*)::bigint from public.listings), 1::bigint, 'owner sees only their own listing');
select lives_ok(
 $$insert into public.source_posts(listing_id,source_url) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1','https://example.invalid/owner-post')$$,
 'owner can attach a source post to their listing'
);
select throws_ok(
 $$insert into public.source_posts(listing_id,source_url) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeef','https://example.invalid/cross-owner')$$,
 '23503', null, 'owner cannot attach a source post to a stranger listing'
);

set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
select ok(not public.is_current_app_owner(), 'stranger fails owner RPC');
select is((select count(*)::bigint from public.listings), 0::bigint, 'stranger sees no listings because only configured owner is authorized');
select throws_ok(
 $$insert into public.listings(title) values ('forbidden stranger listing')$$,
 '42501', null, 'stranger cannot insert a listing'
);

-- An UPDATE blocked by RLS affects zero rows rather than raising an error.
update public.listings
set title = 'tampered'
where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1';
reset role;
select is(
 (select title from public.listings where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1'),
 'Owner fixture',
 'stranger cannot update owner listing'
);
set local role authenticated;

select throws_ok(
 $$select * from public.app_owner$$,
 '42501', null, 'authenticated user cannot read app_owner directly'
);

select * from finish();
rollback;
