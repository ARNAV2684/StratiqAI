-- Security sprint SEC2.D · The advisor role (ADR-0107): like an admin, but never over the owner or the plan.
-- People in Acme: Olga the owner, Ada an admin, Casey the advisor (a fractional CFO), Max a member.
begin;
select plan(13);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-0000000000f1', 'olga@acme.test'),
  ('a0000000-0000-4000-8000-0000000000f2', 'ada@acme.test'),
  ('cf000000-0000-4000-8000-0000000000f3', 'casey@cfo.test'),
  ('a0000000-0000-4000-8000-0000000000f4', 'max@acme.test');

insert into public.companies (id, name) values ('c0000000-0000-4000-8000-00000000000a', 'Acme');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-0000000000f1', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('a0000000-0000-4000-8000-0000000000f2', 'c0000000-0000-4000-8000-00000000000a', 'admin'),
  ('cf000000-0000-4000-8000-0000000000f3', 'c0000000-0000-4000-8000-00000000000a', 'advisor'),
  ('a0000000-0000-4000-8000-0000000000f4', 'c0000000-0000-4000-8000-00000000000a', 'member');

select throws_ok(
  $$ insert into public.memberships (user_id, company_id, role)
     values ('a0000000-0000-4000-8000-0000000000f4', 'c0000000-0000-4000-8000-00000000000a', 'cfo') $$,
  '23514', null,
  'only the five known roles can be stored'
);

create function public.zz_has_role(c uuid, r text) returns boolean language sql stable
  begin atomic select private.has_role(c, r); end;

-- ----- Casey, the advisor ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"cf000000-0000-4000-8000-0000000000f3","role":"authenticated"}';

select ok(public.zz_has_role('c0000000-0000-4000-8000-00000000000a', 'admin'), 'an advisor counts as an admin');
select ok(not public.zz_has_role('c0000000-0000-4000-8000-00000000000a', 'owner'), 'an advisor is not an owner');

select lives_ok(
  $$ insert into public.invites (email, company_id, role)
     values ('analyst@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'viewer') $$,
  'an advisor can invite a viewer'
);
select throws_ok(
  $$ insert into public.invites (email, company_id, role)
     values ('boss@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'owner') $$,
  '42501', null,
  'an advisor can''t invite an owner'
);
select throws_ok(
  $$ insert into public.invites (email, company_id, role)
     values ('second-cfo@cfo.test', 'c0000000-0000-4000-8000-00000000000a', 'advisor') $$,
  '42501', null,
  'an advisor can''t invite another advisor'
);

update public.memberships set role = 'viewer'
  where user_id = 'a0000000-0000-4000-8000-0000000000f1';
update public.memberships set role = 'viewer'
  where user_id = 'a0000000-0000-4000-8000-0000000000f2';
update public.memberships set role = 'viewer'
  where user_id = 'a0000000-0000-4000-8000-0000000000f4';
select is(
  (select count(*)::int from public.audit_log where company_id = 'c0000000-0000-4000-8000-00000000000a') > 0,
  true,
  'an advisor can read the company''s audit log'
);
select throws_ok(
  $$ update public.companies set plan_code = 'standard' where id = 'c0000000-0000-4000-8000-00000000000a' $$,
  '42501', null,
  'an advisor can''t change the company''s plan'
);
reset role;

select is(
  (select role from public.memberships where user_id = 'a0000000-0000-4000-8000-0000000000f1'),
  'owner',
  'an advisor can''t demote the owner'
);
select is(
  (select role from public.memberships where user_id = 'a0000000-0000-4000-8000-0000000000f2'),
  'admin',
  'an advisor can''t demote an admin'
);
select is(
  (select role from public.memberships where user_id = 'a0000000-0000-4000-8000-0000000000f4'),
  'viewer',
  'an advisor can change a member to a viewer, like an admin'
);

-- ----- Ada, an admin, can't touch the advisor ------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-0000000000f2","role":"authenticated"}';
update public.memberships set role = 'viewer' where user_id = 'cf000000-0000-4000-8000-0000000000f3';
reset role;
select is(
  (select role from public.memberships where user_id = 'cf000000-0000-4000-8000-0000000000f3'),
  'advisor',
  'an admin can''t change the advisor''s role'
);

-- ----- Max, a member, isn't an admin -----------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-0000000000f4","role":"authenticated"}';
select ok(not public.zz_has_role('c0000000-0000-4000-8000-00000000000a', 'admin'), 'a viewer (Max, demoted above) is not an admin');
reset role;

select * from finish();
rollback;
