-- S3.4.6 · Staff can't read a client's numbers by default. Break-glass access needs a reason,
-- runs out, and is logged.
begin;
select plan(14);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('50000000-0000-4000-8000-000000000001', 'admin@staff.test'),
  ('50000000-0000-4000-8000-000000000002', 'sales@staff.test'),
  ('50000000-0000-4000-8000-000000000003', 'support@staff.test');
insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');
insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner');
insert into public.staff (user_id, role) values
  ('50000000-0000-4000-8000-000000000001', 'admin'),
  ('50000000-0000-4000-8000-000000000002', 'sales'),
  ('50000000-0000-4000-8000-000000000003', 'support');

-- A stand-in for any table of client numbers: its read policy is the shared helper.
create table public.zz_client_numbers (id int primary key, company_id uuid not null, cash_cents bigint not null);
insert into public.zz_client_numbers values
  (1, 'c0000000-0000-4000-8000-00000000000a', 1234500),
  (2, 'c0000000-0000-4000-8000-00000000000b', 9999900);
grant select on public.zz_client_numbers to authenticated;
create policy zz_numbers_read on public.zz_client_numbers for select to authenticated
  using (private.can_read_company_data(company_id));

-- The company's own member reads its numbers.
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select results_eq($$ select id from public.zz_client_numbers $$, $$ values (1) $$, 'a member reads their own company''s numbers and no one else''s');
select throws_ok(
  $$ select public.open_break_glass('c0000000-0000-4000-8000-00000000000b', 'I would like to look around') $$,
  '42501',
  null,
  'a client can''t open break-glass access'
);

-- Staff admin: nothing by default.
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is_empty($$ select * from public.zz_client_numbers $$, 'a staff admin sees no client numbers by default');
select throws_ok(
  $$ select public.open_break_glass('c0000000-0000-4000-8000-00000000000a', 'short') $$,
  '22023',
  null,
  'break-glass needs a real reason'
);
select lives_ok(
  $$ select public.open_break_glass('c0000000-0000-4000-8000-00000000000a', 'Support ticket 42: founder asked us to check a sync', 30) $$,
  'a staff admin opens break-glass access with a reason'
);
select results_eq($$ select id from public.zz_client_numbers $$, $$ values (1) $$, 'the access covers that one company only');
select is(
  (select count(*)::int from public.audit_log where action = 'break_glass.opened' and company_id = 'c0000000-0000-4000-8000-00000000000a'
     and actor_id = '50000000-0000-4000-8000-000000000001' and details ->> 'reason' like 'Support ticket 42%'),
  1,
  'opening it is logged with who, which company and the reason'
);
select throws_ok(
  $$ insert into public.break_glass_access (staff_user_id, company_id, reason, expires_at)
     values ('50000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'writing the row by hand', now() + interval '1 hour') $$,
  '42501',
  null,
  'the access table can''t be written directly'
);

-- Another staff member doesn't inherit it; sales can't open one at all.
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000002","role":"authenticated"}';
select is_empty($$ select * from public.zz_client_numbers $$, 'one person''s access is not another''s');
select throws_ok(
  $$ select public.open_break_glass('c0000000-0000-4000-8000-00000000000a', 'Sales would like to see the numbers') $$,
  '42501',
  null,
  'sales staff can''t open break-glass access'
);

-- It runs out.
reset role;
update public.break_glass_access set opened_at = now() - interval '2 hours', expires_at = now() - interval '1 hour';
set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is_empty($$ select * from public.zz_client_numbers $$, 'an expired access shows nothing');

-- It can be closed early.
select lives_ok(
  $$ select public.open_break_glass('c0000000-0000-4000-8000-00000000000b', 'Second look for the same support ticket') $$,
  'a second access can be opened'
);
select ok(
  (select public.close_break_glass(id) from public.break_glass_access where company_id = 'c0000000-0000-4000-8000-00000000000b'),
  'the person who opened it can close it early'
);
select is_empty($$ select * from public.zz_client_numbers $$, 'a closed access shows nothing');

reset role;
select * from finish();
rollback;
