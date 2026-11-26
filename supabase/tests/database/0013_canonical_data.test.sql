-- S5.2.7 · The data tables: members read their own company's data; staff see connection status but
-- no numbers unless they hold an open break-glass access; nobody signed in writes; the raw copy is
-- append-only and stores the same object once; the flags and checks hold.
-- (0011 also sweeps every data table: no company reaches another's rows.)
begin;
select plan(13);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test'),
  ('50000000-0000-4000-8000-000000000001', 'admin@staff.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

insert into public.staff (user_id, role) values ('50000000-0000-4000-8000-000000000001', 'admin');

insert into public.connections (company_id, source, status) values
  ('c0000000-0000-4000-8000-00000000000a', 'quickbooks', 'connected');

insert into public.qb_ledger_lines (company_id, id, source_id, currency, txn_id, txn_type, txn_date, account_id, amount_cents, line_order)
values
  ('c0000000-0000-4000-8000-00000000000a', 'qb:line:1:1:1', '1:1:1', 'usd', 'qb:txn:1', 'Deposit', '2026-10-01', 'qb:account:1', 100000, 1),
  ('c0000000-0000-4000-8000-00000000000a', 'qb:line:2:1:1', '2:1:1', 'eur', 'qb:txn:2', 'Deposit', '2026-10-02', 'qb:account:1', 5000, 2);

insert into public.raw_records (company_id, source, object_type, source_id, payload, payload_hash)
values ('c0000000-0000-4000-8000-00000000000a', 'stripe', 'customer', 'cus_1', '{"id":"cus_1"}', repeat('a', 64));

-- ----- As the database owner: the shape holds --------------------------------------------------------

select results_eq(
  $$ select id, is_non_usd from public.qb_ledger_lines order by id $$,
  $$ values ('qb:line:1:1:1', false), ('qb:line:2:1:1', true) $$,
  'a non-USD row is stored and flagged, so the engine can leave it out of sums'
);

select throws_ok(
  $$ update public.raw_records set payload = '{"id":"changed"}' $$,
  'P0001', null,
  'the raw copy is append-only: it can''t be changed'
);

select throws_ok(
  $$ insert into public.raw_records (company_id, source, object_type, source_id, payload, payload_hash)
     values ('c0000000-0000-4000-8000-00000000000a', 'stripe', 'customer', 'cus_1', '{"id":"cus_1"}', repeat('a', 64)) $$,
  '23505', null,
  'the same object received twice is stored once'
);

select throws_ok(
  $$ insert into public.stripe_invoice_lines (company_id, id, source_id, currency, livemode, invoice_id, customer_id,
       line_type, is_recurring, amount_cents, discount_cents, amount_net_cents, period_start_date, period_end_date)
     values ('c0000000-0000-4000-8000-00000000000a', 'stripe:il:x', 'x', 'usd', false, 'stripe:in:x', 'stripe:cus:x',
       'subscription', true, 90000, 1000, 90000, '2026-10-16', '2026-11-16') $$,
  '23514', null,
  'an invoice line''s net amount must be its amount less its discount'
);

select throws_ok(
  $$ insert into public.qb_report_totals (company_id, id, source_id, currency, report, month, row_key, amount_cents)
     values ('c0000000-0000-4000-8000-00000000000a', 'qb:r:x', 'x', 'usd', 'BalanceSheet', '2026-10', 'account', 1) $$,
  '23514', null,
  'an account total must name its account'
);

select ok(
  exists (select 1 from public.audit_log where action = 'connections.insert'
           and company_id = 'c0000000-0000-4000-8000-00000000000a'),
  'a new connection is in the audit log'
);

-- ----- Acme's owner ---------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select count(*)::int from public.qb_ledger_lines $$,
  $$ values (2) $$,
  'a member reads their own company''s ledger'
);
select throws_ok(
  $$ insert into public.qb_ledger_lines (company_id, id, source_id, currency, txn_id, txn_type, txn_date, account_id, amount_cents, line_order)
     values ('c0000000-0000-4000-8000-00000000000a', 'qb:line:9', '9', 'usd', 'qb:txn:9', 'Deposit', '2026-10-03', 'qb:account:1', 1, 3) $$,
  '42501', null,
  'not even the owner writes data from the browser: only the sync jobs do'
);
select throws_ok(
  $$ insert into public.connections (company_id, source) values ('c0000000-0000-4000-8000-00000000000a', 'stripe') $$,
  '42501', null,
  'nobody signed in creates a connection'
);

-- ----- Globex's owner ---------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is_empty($$ select * from public.raw_records $$, 'another company sees none of the raw copies');

-- ----- A staff admin ------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';
select results_eq(
  $$ select status from public.connections where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  $$ values ('connected') $$,
  'staff see a client''s connection status, which is not a number'
);
select is_empty($$ select * from public.qb_ledger_lines $$, 'staff see no client numbers by default');

reset role;
insert into public.break_glass_access (staff_user_id, company_id, reason, expires_at)
values ('50000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a',
        'Support ticket: the founder asked us to check a deposit', now() + interval '1 hour');
set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';
select results_eq(
  $$ select count(*)::int from public.qb_ledger_lines $$,
  $$ values (2) $$,
  'with an open break-glass access, that one staff member reads that one company''s numbers'
);

select * from finish();
rollback;
