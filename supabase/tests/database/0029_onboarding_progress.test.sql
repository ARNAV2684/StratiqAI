-- S4.1.1 · onboarding_progress: one row per company, read by its members and staff, written only by
-- the server. (0011 also sweeps it with every other company table.)
begin;
select plan(13);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('a0000000-0000-4000-8000-000000000002', 'viewer@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test'),
  ('50000000-0000-4000-8000-000000000003', 'support@staff.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a', 'viewer'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

insert into public.staff (user_id, role) values ('50000000-0000-4000-8000-000000000003', 'support');

select results_eq(
  $$ select quickbooks_status, stripe_status, first_sync_status
       from public.onboarding_progress where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  $$ values ('pending', 'pending', 'pending') $$,
  'a new company gets its onboarding row at once, every step pending'
);

select throws_ok(
  $$ update public.onboarding_progress set stripe_status = 'nonsense'
      where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  '23514', null,
  'a step can only hold one of its known statuses'
);

select ok(
  exists (select 1 from public.audit_log where table_name = 'onboarding_progress' and action = 'onboarding_progress.insert'),
  'creating the row is in the audit log'
);

-- ----- Acme's owner ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select company_id::text from public.onboarding_progress $$,
  $$ values ('c0000000-0000-4000-8000-00000000000a') $$,
  'an owner reads their own company''s progress, and no other'
);
select throws_ok(
  $$ update public.onboarding_progress set first_look_at = now()
      where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  '42501', null,
  'not even the owner can mark a step done from the browser'
);
select throws_ok(
  $$ insert into public.onboarding_progress (company_id) values ('c0000000-0000-4000-8000-00000000000b') $$,
  '42501', null,
  'nobody signed in can create a progress row'
);
select throws_ok(
  $$ delete from public.onboarding_progress $$,
  '42501', null,
  'nobody signed in can delete progress'
);

-- ----- Acme's viewer ----------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}';
select results_eq(
  $$ select count(*)::int from public.onboarding_progress $$,
  $$ values (1) $$,
  'a viewer reads their own company''s progress too'
);

-- ----- Support staff ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000003","role":"authenticated"}';
select ok(
  (select count(*) from public.onboarding_progress
    where company_id in ('c0000000-0000-4000-8000-00000000000a', 'c0000000-0000-4000-8000-00000000000b')) = 2,
  'staff read every company''s progress, for the admin console'
);

-- ----- Signed out -------------------------------------------------------------------------------
reset role;
set local role anon;
select throws_ok(
  $$ select * from public.onboarding_progress $$,
  '42501', null,
  'a signed-out visitor can''t read progress at all'
);

-- ----- The server ---------------------------------------------------------------------------------
reset role;
set local role service_role;
select lives_ok(
  $$ update public.onboarding_progress set stripe_status = 'skipped', stripe_at = now()
      where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  'the server moves a company forward'
);
select throws_ok(
  $$ delete from public.onboarding_progress where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  '42501', null,
  'not even the server deletes progress'
);

reset role;
delete from public.companies where id = 'c0000000-0000-4000-8000-00000000000b';
select is_empty(
  $$ select 1 from public.onboarding_progress where company_id = 'c0000000-0000-4000-8000-00000000000b' $$,
  'the row leaves with its company'
);

select * from finish();
rollback;
