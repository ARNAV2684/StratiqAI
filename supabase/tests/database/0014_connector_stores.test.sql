-- S6 chunk C · What the data connectors store: raw copies may return to an earlier content, deletions
-- are flagged, cursors and processed events are for the server only, and connection secrets live in
-- Vault behind three functions only the server's key may call (ADR-0021, ADR-0071).
begin;
select plan(14);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test');
insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme');
insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner');

-- ----- raw_records ----------------------------------------------------------------------------------

insert into public.raw_records (company_id, source, object_type, source_id, payload, payload_hash, version, source_timestamp)
values
  ('c0000000-0000-4000-8000-00000000000a', 'stripe', 'customer', 'cus_1', '{"id":"cus_1","name":"A"}', repeat('a', 64), 1, 1793491200),
  ('c0000000-0000-4000-8000-00000000000a', 'stripe', 'customer', 'cus_1', '{"id":"cus_1","name":"B"}', repeat('b', 64), 2, 1793577600);

select lives_ok(
  $$ insert into public.raw_records (company_id, source, object_type, source_id, payload, payload_hash, version, deleted)
     values ('c0000000-0000-4000-8000-00000000000a', 'stripe', 'customer', 'cus_1', '{"id":"cus_1","name":"A"}', repeat('a', 64), 3, true) $$,
  'content that goes back to an earlier copy is stored again as a new version'
);
select throws_ok(
  $$ insert into public.raw_records (company_id, source, object_type, source_id, payload, payload_hash, version)
     values ('c0000000-0000-4000-8000-00000000000a', 'stripe', 'customer', 'cus_1', '{"id":"cus_1"}', repeat('c', 64), 3) $$,
  '23505', null,
  'one version of an object is stored once'
);
select results_eq(
  $$ select version, deleted from public.raw_records where source_id = 'cus_1' order by version $$,
  $$ values (1, false), (2, false), (3, true) $$,
  'every version is kept, and the deletion is flagged rather than erased'
);

-- ----- connections ------------------------------------------------------------------------------------

select throws_ok(
  $$ insert into public.connections (company_id, source, external_account_hash)
     values ('c0000000-0000-4000-8000-00000000000a', 'stripe', 'acct_123') $$,
  '23514', null,
  'a connection keeps only a fingerprint of the account, never the account ID'
);
select lives_ok(
  $$ insert into public.connections (company_id, source, status, method, livemode, token_ref, external_account_hash)
     values ('c0000000-0000-4000-8000-00000000000a', 'stripe', 'connected', 'direct_key', false,
             'connection/stripe/c0000000-0000-4000-8000-00000000000a', null) $$,
  'a sandbox connection by direct key is stored with its secret''s name only'
);

-- ----- sync_cursors and processed_events ----------------------------------------------------------------

insert into public.sync_cursors (company_id, source, job, step, cursor, count)
values ('c0000000-0000-4000-8000-00000000000a', 'stripe', 'first-load', 'invoice', 'in_100', 100);
insert into public.processed_events (source, event_id, processed_at) values ('stripe', 'evt_1', now());

select throws_ok(
  $$ insert into public.processed_events (source, event_id, processed_at) values ('stripe', 'evt_1', now()) $$,
  '23505', null,
  'an event is recorded once'
);

-- ----- connection secrets, as the server's key -------------------------------------------------------------

set local role service_role;
select lives_ok(
  $$ select public.connection_secret_put('connection/stripe/c0000000-0000-4000-8000-00000000000a', '{"kind":"direct-key","key":"rk_test_x"}') $$,
  'the server stores a connection secret'
);
select is(
  public.connection_secret_get('connection/stripe/c0000000-0000-4000-8000-00000000000a'),
  '{"kind":"direct-key","key":"rk_test_x"}',
  'and reads it back'
);
select lives_ok(
  $$ select public.connection_secret_put('connection/stripe/c0000000-0000-4000-8000-00000000000a', '{"kind":"direct-key","key":"rk_test_y"}') $$,
  'storing again replaces it'
);
select throws_ok(
  $$ select public.connection_secret_put('anything-else', 'x') $$,
  '22023', null,
  'only connection secret names are accepted'
);
reset role;

select ok(
  (select count(*) = 1 and bool_and(s.secret <> '{"kind":"direct-key","key":"rk_test_y"}')
     from vault.secrets s where s.name = 'connection/stripe/c0000000-0000-4000-8000-00000000000a'),
  'Vault holds one secret under that name, encrypted'
);

-- ----- Acme's owner: none of it ----------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.connection_secret_get('connection/stripe/c0000000-0000-4000-8000-00000000000a') $$,
  '42501', null,
  'not even the owner can read a connection secret'
);
select throws_ok(
  $$ select * from public.sync_cursors $$,
  '42501', null,
  'sync cursors are for the server only'
);
reset role;

set local role service_role;
select public.connection_secret_delete('connection/stripe/c0000000-0000-4000-8000-00000000000a');
select is(
  public.connection_secret_get('connection/stripe/c0000000-0000-4000-8000-00000000000a'),
  null,
  'a deleted secret is gone'
);
reset role;

select * from finish();
rollback;
