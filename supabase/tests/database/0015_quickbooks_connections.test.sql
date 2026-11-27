-- S7 chunk C · QuickBooks connections keep their environment and approval expiry; the token-refresh
-- lease lets one holder at a time, expires, is released only by its holder, and only the server's key
-- can use it.
begin;
select plan(10);

insert into auth.users (id, email) values ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test');
insert into public.companies (id, name) values ('c0000000-0000-4000-8000-00000000000a', 'Acme');
insert into public.memberships (user_id, company_id, role)
values ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner');

select lives_ok(
  $$ insert into public.connections (company_id, source, status, method, environment, refresh_token_expires_at, token_ref)
     values ('c0000000-0000-4000-8000-00000000000a', 'quickbooks', 'connected', 'oauth', 'sandbox', now() + interval '100 days',
             'connection/quickbooks/c0000000-0000-4000-8000-00000000000a') $$,
  'a QuickBooks connection keeps its environment and when its approval lapses'
);
select throws_ok(
  $$ update public.connections set environment = 'staging' where source = 'quickbooks' $$,
  '23514', null,
  'the environment is sandbox or production'
);

set local role service_role;
select is(public.connector_lock_acquire('quickbooks-token:acme', 'a1111111-0000-4000-8000-000000000001', 60), true, 'the first holder takes the lease');
select is(public.connector_lock_acquire('quickbooks-token:acme', 'b2222222-0000-4000-8000-000000000002', 60), false, 'a second holder waits while it is held');
select is(public.connector_lock_acquire('quickbooks-token:acme', 'a1111111-0000-4000-8000-000000000001', 60), true, 'the holder can renew it');
select public.connector_lock_release('quickbooks-token:acme', 'b2222222-0000-4000-8000-000000000002');
select is(public.connector_lock_acquire('quickbooks-token:acme', 'b2222222-0000-4000-8000-000000000002', 60), false, 'only the holder can release it');
select public.connector_lock_release('quickbooks-token:acme', 'a1111111-0000-4000-8000-000000000001');
select is(public.connector_lock_acquire('quickbooks-token:acme', 'b2222222-0000-4000-8000-000000000002', 60), true, 'once released, the next holder takes it');
reset role;

update public.connector_locks set expires_at = now() - interval '1 second' where key = 'quickbooks-token:acme';
set local role service_role;
select is(public.connector_lock_acquire('quickbooks-token:acme', 'c3333333-0000-4000-8000-000000000003', 60), true, 'an expired lease can be taken');
select throws_ok(
  $$ select public.connector_lock_acquire('k', 'c3333333-0000-4000-8000-000000000003', 3600) $$,
  '22023', null,
  'a lease lasts at most 15 minutes'
);
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.connector_lock_acquire('quickbooks-token:acme', 'a0000000-0000-4000-8000-000000000001', 60) $$,
  '42501', null,
  'nobody signed in can take a lease'
);
reset role;

select * from finish();
rollback;
