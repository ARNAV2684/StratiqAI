-- S3.1.6 · The access helpers and the policies on the accounts tables.
-- People: A-owner and A-viewer in Acme; B-owner in Globex; staff admin, sales, support.
begin;
select plan(39);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('a0000000-0000-4000-8000-000000000002', 'viewer@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test'),
  ('50000000-0000-4000-8000-000000000001', 'admin@staff.test'),
  ('50000000-0000-4000-8000-000000000002', 'sales@staff.test'),
  ('50000000-0000-4000-8000-000000000003', 'support@staff.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a', 'viewer'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

insert into public.staff (user_id, role) values
  ('50000000-0000-4000-8000-000000000001', 'admin'),
  ('50000000-0000-4000-8000-000000000002', 'sales'),
  ('50000000-0000-4000-8000-000000000003', 'support');

insert into public.leads (id, name, work_email, company, stage) values
  ('1ead0000-0000-4000-8000-000000000001', 'Lena Lead', 'lena@lead.test', 'LeadCo', 'seed');

insert into public.invites (id, email, company_id, role) values
  ('17170000-0000-4000-8000-00000000000a', 'new@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'member'),
  ('17170000-0000-4000-8000-00000000000b', 'new@globex.test', 'c0000000-0000-4000-8000-00000000000b', 'member');

-- The helpers live in a schema the API roles can't name, so the tests reach them through
-- pre-parsed wrappers (exactly how a policy reaches them).
create function public.zz_is_member(c uuid) returns boolean language sql stable
  begin atomic select private.is_member(c); end;
create function public.zz_has_role(c uuid, r text) returns boolean language sql stable
  begin atomic select private.has_role(c, r); end;
create function public.zz_is_staff(r text default null) returns boolean language sql stable
  begin atomic select private.is_staff(r); end;

select is(
  (select count(*)::int from public.profiles where email like '%.test'),
  6,
  'a profile is created for every new login'
);

-- ----- A-owner ---------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select throws_ok($$ select private.is_member('c0000000-0000-4000-8000-00000000000a') $$, '42501', null, 'the private schema can''t be reached by name from the API roles');
select ok(public.zz_is_member('c0000000-0000-4000-8000-00000000000a'), 'is_member: true for own company');
select ok(not public.zz_is_member('c0000000-0000-4000-8000-00000000000b'), 'is_member: false for another company');
select ok(public.zz_has_role('c0000000-0000-4000-8000-00000000000a', 'admin'), 'has_role: an owner counts as admin or higher');
select ok(not public.zz_has_role('c0000000-0000-4000-8000-00000000000b', 'viewer'), 'has_role: false for another company');
select ok(not public.zz_is_staff(), 'is_staff: a client is not staff');

select results_eq(
  $$ select name from public.companies order by 1 $$,
  $$ values ('Acme') $$,
  'a member sees only their own company'
);
select results_eq(
  $$ select count(*)::int from public.memberships $$,
  $$ values (2) $$,
  'a member sees only their own company''s memberships'
);
select results_eq(
  $$ select email from public.profiles order by 1 $$,
  $$ values ('owner@acme.test'), ('viewer@acme.test') $$,
  'a member sees their own profile and their teammates'', nobody else''s'
);
select is_empty($$ select * from public.leads $$, 'a client can''t read leads');
select is_empty($$ select * from public.staff $$, 'a client can''t read the staff list');
select results_eq(
  $$ select email from public.invites $$,
  $$ values ('new@acme.test') $$,
  'an owner sees only their own company''s invites'
);

update public.companies set name = 'Acme Renamed' where id = 'c0000000-0000-4000-8000-00000000000a';
update public.companies set name = 'Hacked' where id = 'c0000000-0000-4000-8000-00000000000b';
select throws_ok(
  $$ update public.companies set plan_code = 'standard' where id = 'c0000000-0000-4000-8000-00000000000a' $$,
  '42501',
  null,
  'an owner can''t change the plan the team set'
);
select throws_ok(
  $$ insert into public.companies (name) values ('Sneaky Co') $$,
  '42501',
  null,
  'a client can''t create a company'
);
select throws_ok(
  $$ insert into public.memberships (user_id, company_id, role)
     values ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner') $$,
  '42501',
  null,
  'a client can''t add themselves to another company'
);
select throws_ok(
  $$ insert into public.invites (email, company_id, role, invited_by)
     values ('x@globex.test', 'c0000000-0000-4000-8000-00000000000b', 'member', 'a0000000-0000-4000-8000-000000000001') $$,
  '42501',
  null,
  'an owner can''t invite into another company'
);
select throws_ok(
  $$ insert into public.invites (email, company_id, role, invited_by)
     values ('x@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'owner', 'a0000000-0000-4000-8000-000000000001') $$,
  '42501',
  null,
  'an owner can''t invite another owner'
);
select lives_ok(
  $$ insert into public.invites (email, company_id, role)
     values ('mate@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'viewer') $$,
  'an owner can invite a viewer to their own company'
);
select throws_ok(
  $$ update public.memberships set role = 'owner' where user_id = 'a0000000-0000-4000-8000-000000000002' $$,
  '42501',
  null,
  'promoting a teammate to owner is refused'
);
update public.invites set status = 'cancelled' where id = '17170000-0000-4000-8000-00000000000b';
update public.profiles set full_name = 'Not Me' where id = 'b0000000-0000-4000-8000-000000000001';
select throws_ok(
  $$ update public.profiles set email = 'other@acme.test' where id = 'a0000000-0000-4000-8000-000000000001' $$,
  '42501',
  null,
  'nobody edits a profile''s email directly'
);

reset role;
select is((select name from public.companies where id = 'c0000000-0000-4000-8000-00000000000a'), 'Acme Renamed', 'an owner can rename their own company');
select is((select name from public.companies where id = 'c0000000-0000-4000-8000-00000000000b'), 'Globex', 'an owner can''t rename another company');
select is((select role from public.memberships where user_id = 'a0000000-0000-4000-8000-000000000002'), 'viewer', 'an owner can''t promote a teammate to owner');
select is((select status from public.invites where id = '17170000-0000-4000-8000-00000000000b'), 'pending', 'an owner can''t cancel another company''s invite');
select is((select full_name from public.profiles where id = 'b0000000-0000-4000-8000-000000000001'), null, 'nobody edits another person''s profile');

-- ----- A-viewer: reads, never writes --------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}';

select ok(not public.zz_has_role('c0000000-0000-4000-8000-00000000000a', 'member'), 'has_role: a viewer is below member');
select is_empty($$ select * from public.invites $$, 'a viewer can''t read invites');
update public.companies set name = 'Viewer Was Here' where id = 'c0000000-0000-4000-8000-00000000000a';
delete from public.memberships where user_id = 'a0000000-0000-4000-8000-000000000001';
select throws_ok(
  $$ insert into public.invites (email, company_id, role, invited_by)
     values ('v@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'viewer', 'a0000000-0000-4000-8000-000000000002') $$,
  '42501',
  null,
  'a viewer can''t invite anyone'
);

reset role;
select is((select name from public.companies where id = 'c0000000-0000-4000-8000-00000000000a'), 'Acme Renamed', 'a viewer can''t edit the company');
select is((select count(*)::int from public.memberships where company_id = 'c0000000-0000-4000-8000-00000000000a'), 2, 'a viewer can''t remove a teammate');

-- ----- Staff -------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000002","role":"authenticated"}';

select ok(public.zz_is_staff() and public.zz_is_staff('sales') and not public.zz_is_staff('admin'), 'is_staff: matches the exact role, or any role when none is given');
select ok(not public.zz_is_member('c0000000-0000-4000-8000-00000000000a'), 'being staff is not a membership of any company');
-- Counts only this test's lead, so leads left by local end-to-end runs don't change the answer (ST7).
select is((select count(*)::int from public.leads where id = '1ead0000-0000-4000-8000-000000000001'), 1, 'sales staff read leads');
select is((select count(*)::int from public.companies where name in ('Acme Renamed', 'Globex')), 2, 'staff see the list of companies');
update public.leads set status = 'contacted' where id = '1ead0000-0000-4000-8000-000000000001';
select throws_ok(
  $$ insert into public.staff (user_id, role) values ('a0000000-0000-4000-8000-000000000001', 'admin') $$,
  '42501',
  null,
  'sales staff can''t make someone staff'
);

set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000003","role":"authenticated"}';
update public.leads set status = 'lost' where id = '1ead0000-0000-4000-8000-000000000001';
select throws_ok(
  $$ insert into public.companies (name) values ('Support Co') $$,
  '42501',
  null,
  'support staff can''t create a company'
);

reset role;
select is((select status from public.leads where id = '1ead0000-0000-4000-8000-000000000001'), 'contacted', 'sales can update a lead; support can only read it');

-- ----- Signed out --------------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select * from public.companies $$, '42501', null, 'a signed-out visitor has no access to the tables at all');
reset role;

select * from finish();
rollback;
