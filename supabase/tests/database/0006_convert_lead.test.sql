-- S3.4.3 · Convert a lead to a client: server only, staff only, all or nothing, once.
begin;
select plan(12);

insert into auth.users (id, email) values
  ('50000000-0000-4000-8000-000000000002', 'sales@staff.test'),
  ('50000000-0000-4000-8000-000000000003', 'support@staff.test'),
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test');
insert into public.staff (user_id, role) values
  ('50000000-0000-4000-8000-000000000002', 'sales'),
  ('50000000-0000-4000-8000-000000000003', 'support');
insert into public.leads (id, name, work_email, company, stage) values
  ('1ead0000-0000-4000-8000-000000000001', 'Lena Lead', 'Lena@Lead.test', 'LeadCo', 'series-a');

select ok(
  not has_function_privilege('authenticated', 'public.convert_lead_to_client(uuid, uuid, text)', 'execute')
    and not has_function_privilege('anon', 'public.convert_lead_to_client(uuid, uuid, text)', 'execute'),
  'converting a lead is not executable by signed-in or signed-out API callers'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000002","role":"authenticated"}';
select throws_ok(
  $$ select * from public.convert_lead_to_client('50000000-0000-4000-8000-000000000002', '1ead0000-0000-4000-8000-000000000001', 'standard') $$,
  '42501',
  null,
  'even sales staff can''t reach it through the API: only the server can'
);
reset role;

set local role service_role;
select throws_ok(
  $$ select * from public.convert_lead_to_client('a0000000-0000-4000-8000-000000000001', '1ead0000-0000-4000-8000-000000000001', 'standard') $$,
  '42501',
  null,
  'the function refuses a person who is not staff'
);
select throws_ok(
  $$ select * from public.convert_lead_to_client('50000000-0000-4000-8000-000000000003', '1ead0000-0000-4000-8000-000000000001', 'standard') $$,
  '42501',
  null,
  'support staff can''t convert a lead'
);
select throws_ok(
  $$ select * from public.convert_lead_to_client('50000000-0000-4000-8000-000000000002', '1ead0000-0000-4000-8000-000000000001', 'free') $$,
  '22023',
  null,
  'an unknown plan is refused'
);
select is((select count(*)::int from public.companies where name = 'LeadCo'), 0, 'a refused conversion leaves nothing behind');

select lives_ok(
  $$ select * from public.convert_lead_to_client('50000000-0000-4000-8000-000000000002', '1ead0000-0000-4000-8000-000000000001', 'early-bird') $$,
  'the server converts the lead for a sales staff member'
);
select throws_ok(
  $$ select * from public.convert_lead_to_client('50000000-0000-4000-8000-000000000002', '1ead0000-0000-4000-8000-000000000001', 'early-bird') $$,
  '23505',
  null,
  'a lead converts once'
);
reset role;

select results_eq(
  $$ select c.name, c.stage, c.plan_code, c.status from public.companies c
     join public.leads l on l.converted_company_id = c.id where l.id = '1ead0000-0000-4000-8000-000000000001' $$,
  $$ values ('LeadCo', 'series-a', 'early-bird', 'invited') $$,
  'the company is created from the lead, with the chosen plan'
);
select results_eq(
  $$ select i.email, i.role, i.status, i.invited_by from public.invites i
     where i.lead_id = '1ead0000-0000-4000-8000-000000000001' $$,
  $$ values ('lena@lead.test', 'owner', 'pending', '50000000-0000-4000-8000-000000000002'::uuid) $$,
  'the founder is invited as owner, by that staff member, with a lower-cased address'
);
select is(
  (select status from public.leads where id = '1ead0000-0000-4000-8000-000000000001'),
  'closed-won',
  'the lead is marked closed (won)'
);
select is(
  (select count(*)::int from public.audit_log
     where action = 'leads.converted' and actor_id = '50000000-0000-4000-8000-000000000002'
       and row_id = '1ead0000-0000-4000-8000-000000000001' and details ->> 'plan_code' = 'early-bird'),
  1,
  'the conversion is logged with who did it'
);

select * from finish();
rollback;
