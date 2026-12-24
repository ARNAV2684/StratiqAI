-- Security sprint SEC3.B · Two-step sign-in, held by the database itself. A page or route that forgets to ask
-- still gets nothing. Acme has an owner (Olga), an admin, a CFO, a member and a viewer; Sam is StratiqAI staff;
-- Nia has a login and no company yet. Every role needs it (ADR-0115).
begin;
select plan(38);

-- ----- Every table, now and later ------------------------------------------------------------------
create function pg_temp.tables_without_two_step() returns text language sql as $$
  select coalesce(string_agg(c.relname::text collate "default", ', '), '')
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p')
    and not exists (
      select 1 from pg_policies p
      where p.schemaname = 'public' and p.tablename = c.relname
        and p.policyname = 'two_step' and p.permissive = 'RESTRICTIVE' and p.cmd = 'ALL'
        and p.roles = '{authenticated}' and p.qual ~ 'two_step_ok'
    )
$$;
select is(pg_temp.tables_without_two_step(), '', 'every table asks for two-step sign-in');
create table public.zz_two_step_probe (id int primary key);
select is(pg_temp.tables_without_two_step(), '', 'a new table asks for it without anyone adding it');
drop policy two_step on public.zz_two_step_probe;
select is(pg_temp.tables_without_two_step(), 'zz_two_step_probe', 'and this check catches a table that doesn''t');
drop table public.zz_two_step_probe;

-- ----- People --------------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000321', 'olga@acme.test'),
  ('a0000000-0000-4000-8000-000000000322', 'adam@acme.test'),
  ('a0000000-0000-4000-8000-000000000323', 'priya@cfo.test'),
  ('a0000000-0000-4000-8000-000000000324', 'mia@acme.test'),
  ('a0000000-0000-4000-8000-000000000325', 'vic@acme.test'),
  ('a0000000-0000-4000-8000-000000000326', 'sam@staff.test'),
  ('a0000000-0000-4000-8000-000000000327', 'lee@left.test'),
  ('a0000000-0000-4000-8000-000000000328', 'nia@new.test');
insert into public.staff (user_id, role, active) values
  ('a0000000-0000-4000-8000-000000000326', 'support', true),
  ('a0000000-0000-4000-8000-000000000327', 'support', false);
insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-000000000321', 'Acme'),
  ('c0000000-0000-4000-8000-000000000322', 'Globex');
insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000321', 'c0000000-0000-4000-8000-000000000321', 'owner'),
  ('a0000000-0000-4000-8000-000000000322', 'c0000000-0000-4000-8000-000000000321', 'admin'),
  ('a0000000-0000-4000-8000-000000000323', 'c0000000-0000-4000-8000-000000000321', 'advisor'),
  ('a0000000-0000-4000-8000-000000000324', 'c0000000-0000-4000-8000-000000000321', 'member'),
  ('a0000000-0000-4000-8000-000000000325', 'c0000000-0000-4000-8000-000000000321', 'viewer');
insert into public.qb_accounts (company_id, id, source_id, currency, name, fully_qualified_name, account_type, cash_flow_class)
  values ('c0000000-0000-4000-8000-000000000321', 'qb:account:1', '1', 'usd', 'Checking', 'Checking', 'Bank', 'cash');

create function pg_temp.set_phone(p_user text, p_status text) returns void language sql as $$
  delete from auth.mfa_factors where user_id = p_user::uuid;
  insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at)
  select gen_random_uuid(), p_user::uuid, 'totp', p_status::auth.factor_status, now(), now() where p_status <> '';
$$;

-- What someone reads: Acme and its books, plus every person and membership they can see.
create function pg_temp.rows_seen() returns bigint language sql as $$
  select (select count(*) from public.companies where id = 'c0000000-0000-4000-8000-000000000321')
       + (select count(*) from public.qb_accounts where company_id = 'c0000000-0000-4000-8000-000000000321')
       + (select count(*) from public.memberships where company_id = 'c0000000-0000-4000-8000-000000000321')
$$;
create function pg_temp.sees(p_user text, p_aal text) returns bigint language plpgsql as $$
declare v bigint;
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
  v := pg_temp.rows_seen();
  reset role;
  perform set_config('request.jwt.claims', '', true);
  return v;
end $$;
create function pg_temp.told(p_user text) returns boolean language plpgsql as $$
declare v boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v := public.two_step_required();
  reset role;
  perform set_config('request.jwt.claims', '', true);
  return v;
end $$;

-- ----- The switch is off: nobody is made to set it up, but a phone that is set up always counts ------
select is((select two_step_required from private.security_settings), false, 'the switch starts off');
select is(pg_temp.told('a0000000-0000-4000-8000-000000000321'), false, 'so the owner isn''t told to set it up');
select is(pg_temp.told('a0000000-0000-4000-8000-000000000324'), false, 'nor is a member');
select is(pg_temp.told('a0000000-0000-4000-8000-000000000325'), false, 'nor is a viewer');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000321', 'aal1'), 7::bigint, 'and reads Acme with a password');
select pg_temp.set_phone('a0000000-0000-4000-8000-000000000321', 'unverified');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000321', 'aal1'), 7::bigint, 'a set-up never finished changes nothing');
select pg_temp.set_phone('a0000000-0000-4000-8000-000000000321', 'verified');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000321', 'aal1'), 0::bigint, 'with a phone set up, the password alone reads nothing');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000321', null), 0::bigint, 'nor does a sign-in that doesn''t say');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000321', 'aal2'), 7::bigint, 'the code opens it');
select pg_temp.set_phone('a0000000-0000-4000-8000-000000000324', 'verified');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000324', 'aal1'), 0::bigint, 'the same for a member with one');
select pg_temp.set_phone('a0000000-0000-4000-8000-000000000324', '');
select pg_temp.set_phone('a0000000-0000-4000-8000-000000000321', '');

-- ----- The switch is on ------------------------------------------------------------------------------
update private.security_settings set two_step_required = true;
select is(pg_temp.told('a0000000-0000-4000-8000-000000000321'), true, 'the owner is told to set it up');
select is(pg_temp.told('a0000000-0000-4000-8000-000000000322'), true, 'so is an admin');
select is(pg_temp.told('a0000000-0000-4000-8000-000000000323'), true, 'so is the CFO');
select is(pg_temp.told('a0000000-0000-4000-8000-000000000326'), true, 'so is StratiqAI staff');
select is(pg_temp.told('a0000000-0000-4000-8000-000000000324'), true, 'so is a member');
select is(pg_temp.told('a0000000-0000-4000-8000-000000000325'), true, 'so is a viewer');
select is(pg_temp.told('a0000000-0000-4000-8000-000000000327'), false, 'staff who left aren''t: they reach nothing');
select is(pg_temp.told('a0000000-0000-4000-8000-000000000328'), false, 'nor is a login with no company yet');
select is(
  (select string_agg(distinct m.role, ', ' order by m.role) from public.memberships m
   where m.company_id = 'c0000000-0000-4000-8000-000000000321'),
  'admin, advisor, member, owner, viewer', 'all five company roles are in this test');

select is(pg_temp.sees('a0000000-0000-4000-8000-000000000321', 'aal1'), 0::bigint, 'without a phone the owner reads nothing');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000322', 'aal1'), 0::bigint, 'nor the admin');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000323', 'aal1'), 0::bigint, 'nor the CFO');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000326', 'aal1'), 0::bigint, 'nor staff');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000324', 'aal1'), 0::bigint, 'nor the member');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000325', 'aal1'), 0::bigint, 'nor the viewer');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000321', 'aal2'), 0::bigint, 'a phone taken off ends its old sign-ins');
select pg_temp.set_phone('a0000000-0000-4000-8000-000000000321', 'verified');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000321', 'aal2'), 7::bigint, 'the owner with a phone and its code reads Acme');

select pg_temp.set_phone('a0000000-0000-4000-8000-000000000324', 'verified');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000324', 'aal2'), 7::bigint, 'so does the member');
select pg_temp.set_phone('a0000000-0000-4000-8000-000000000325', 'verified');
select is(pg_temp.sees('a0000000-0000-4000-8000-000000000325', 'aal2'), 7::bigint, 'and the viewer');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000328', 'c0000000-0000-4000-8000-000000000322', 'viewer');
select is(pg_temp.told('a0000000-0000-4000-8000-000000000328'), true, 'joining any company, even to view, asks for it');

-- ----- Writing, and the switch itself ----------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000321","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$ insert into public.invites (email, company_id, role) values ('x@acme.test', 'c0000000-0000-4000-8000-000000000321', 'viewer') $$,
  '42501', null, 'the password alone can''t invite anyone'
);
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000321","role":"authenticated","aal":"aal2"}';
select lives_ok(
  $$ insert into public.invites (email, company_id, role) values ('x@acme.test', 'c0000000-0000-4000-8000-000000000321', 'viewer') $$,
  'with the code the owner can'
);
select throws_ok('select * from private.security_settings', '42501', null, 'no signed-in person can read the switch');
select throws_ok('update private.security_settings set two_step_required = false', '42501', null, 'or turn it off');
reset role;
set local request.jwt.claims = '';

set local role service_role;
select is(pg_temp.rows_seen(), 7::bigint, 'the server''s own key and the jobs are unchanged');
reset role;

select * from finish();
rollback;
