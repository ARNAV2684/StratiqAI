-- S3.1.7 · The audit log records every change and can't be edited by anyone.
begin;
select plan(15);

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
insert into public.leads (id, name, work_email, company, stage) values
  ('1ead0000-0000-4000-8000-000000000001', 'Lena Lead', 'lena@lead.test', 'LeadCo', 'seed');

select ok(
  exists (select 1 from public.audit_log where action = 'companies.insert' and row_id = 'c0000000-0000-4000-8000-00000000000a' and actor_type = 'system'),
  'an insert is logged; with nobody signed in the actor is the system'
);
select ok(
  exists (select 1 from public.audit_log where action = 'leads.insert' and row_id = '1ead0000-0000-4000-8000-000000000001'),
  'a new lead is logged'
);
select ok(
  exists (select 1 from public.audit_log where action = 'profiles.insert' and row_id = 'a0000000-0000-4000-8000-000000000001'),
  'a new login is logged'
);

-- A staff member changes a lead: who, what, which row, from where.
set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';
set local request.headers = '{"x-sq-ip":"203.0.113.9","x-sq-user-agent":"pgTAP browser"}';
update public.leads set status = 'contacted', notes = 'Called on Tuesday. Secret detail.' where id = '1ead0000-0000-4000-8000-000000000001';
update public.leads set status = 'contacted' where id = '1ead0000-0000-4000-8000-000000000001';

select results_eq(
  $$ select actor_id, actor_type, table_name, row_id, details ->> 'reported_ip', details ->> 'reported_user_agent',
            details -> 'status' ->> 'from', details -> 'status' ->> 'to'
     from public.audit_log where action = 'leads.update' $$,
  $$ values ('50000000-0000-4000-8000-000000000001'::uuid, 'staff', 'leads',
            '1ead0000-0000-4000-8000-000000000001', '203.0.113.9', 'pgTAP browser', 'new', 'contacted') $$,
  'an update is logged once with who, what, which row and where it says it came from (ST3: headers from a signed-in caller are kept as "reported"); an update that changes nothing is not'
);
select is(
  (select details -> 'changed' from public.audit_log where action = 'leads.update'),
  '["notes", "status"]'::jsonb,
  'the entry names the fields that changed'
);
select ok(
  not exists (select 1 from public.audit_log where details::text like '%Secret detail%' or details::text like '%lena@lead.test%'),
  'the log never stores notes, names or emails'
);

select throws_ok($$ update public.audit_log set action = 'tampered.entry' $$, '42501', null, 'a staff admin can''t update the audit log');
select throws_ok($$ delete from public.audit_log $$, '42501', null, 'a staff admin can''t delete from the audit log');
select throws_ok(
  $$ insert into public.audit_log (actor_type, action) values ('system', 'forged.entry') $$,
  '42501',
  null,
  'a signed-in person can''t write to the audit log directly'
);
select throws_ok(
  $$ select public.audit_event('forged.entry') $$,
  '42501',
  null,
  'a signed-in person can''t call the server''s audit function'
);
select ok((select count(*) from public.audit_log) > 5, 'a staff admin reads the whole log');

-- A company owner reads only their own company's entries.
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select results_eq(
  $$ select distinct company_id from public.audit_log $$,
  $$ values ('c0000000-0000-4000-8000-00000000000a'::uuid) $$,
  'an owner sees only their own company''s audit entries'
);

-- Even the server's own key can't edit history.
reset role;
set local role service_role;
select throws_ok($$ update public.audit_log set action = 'tampered.entry' $$, '42501', null, 'the service role can''t update the audit log');
select throws_ok($$ delete from public.audit_log $$, '42501', null, 'the service role can''t delete from the audit log');
reset role;
select throws_ok($$ truncate public.audit_log $$, '42501', null, 'not even the database owner can truncate the audit log');

select * from finish();
rollback;
