-- Stabilization ST3.A · The security fixes of 19 Nov 2026 (ADR-0060).
-- People: Acme admin, Acme member, an outsider with no company; Globex owner; a newcomer.
begin;
select plan(19);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'admin@acme.test'),
  ('a0000000-0000-4000-8000-000000000002', 'member@acme.test'),
  ('e0000000-0000-4000-8000-000000000001', 'outsider@else.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test'),
  ('d0000000-0000-4000-8000-000000000001', 'new@person.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex'),
  ('c0000000-0000-4000-8000-00000000000c', 'Initech');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'admin'),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a', 'member'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

-- ---------------------------------------------------------------------------------------------
-- 1. Memberships: an admin may change a teammate's role, and nothing else.
-- ---------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select throws_ok(
  $$ update public.memberships set user_id = 'e0000000-0000-4000-8000-000000000001'
     where user_id = 'a0000000-0000-4000-8000-000000000002' $$,
  '42501', null,
  'an admin can''t move a membership to another login (that would skip the invite)'
);
select throws_ok(
  $$ insert into public.memberships (user_id, company_id, role)
     values ('e0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'member') $$,
  '42501', null,
  'nobody signed in can create a membership; only accepting an invite does'
);
select lives_ok(
  $$ update public.memberships set role = 'viewer' where user_id = 'a0000000-0000-4000-8000-000000000002' $$,
  'an admin can still change a teammate''s role'
);

-- ---------------------------------------------------------------------------------------------
-- 2. Invites: the database sets who sent it and when it ends; an admin may only cancel.
-- ---------------------------------------------------------------------------------------------
select lives_ok(
  $$ insert into public.invites (email, company_id, role)
     values ('teammate@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'member') $$,
  'an admin can invite a teammate with just email, company and role'
);
select throws_ok(
  $$ insert into public.invites (email, company_id, role, expires_at)
     values ('late@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'member', now() + interval '10 years') $$,
  '42501', null,
  'an admin can''t choose when an invite ends'
);
select throws_ok(
  $$ insert into public.invites (email, company_id, role, invited_by)
     values ('fake@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'member', 'a0000000-0000-4000-8000-000000000002') $$,
  '42501', null,
  'an admin can''t say someone else sent the invite'
);
select throws_ok(
  $$ update public.invites set email = 'someone-else@else.test' where email = 'teammate@acme.test' $$,
  '42501', null,
  'an admin can''t change who an invite is for'
);
select lives_ok(
  $$ update public.invites set status = 'cancelled', cancelled_at = now() where email = 'teammate@acme.test' $$,
  'an admin can cancel an open invite'
);
update public.invites set status = 'pending' where email = 'teammate@acme.test';
reset role;

select is(
  (select status from public.invites where email = 'teammate@acme.test'),
  'cancelled',
  'a cancelled invite can''t be re-opened by an admin'
);
select is(
  (select invited_by from public.invites where email = 'teammate@acme.test'),
  'a0000000-0000-4000-8000-000000000001'::uuid,
  'the database recorded the admin as the sender'
);
select ok(
  (select expires_at between now() + interval '6 days 23 hours' and now() + interval '7 days 1 hour'
     from public.invites where email = 'teammate@acme.test'),
  'the invite ends 7 days after it was made (ADR-0060)'
);

-- ---------------------------------------------------------------------------------------------
-- 3. Invites join every company that sent one (SEC2.A, ADR-0106; was one company per login).
-- ---------------------------------------------------------------------------------------------
insert into public.invites (email, company_id, role, created_at) values
  ('owner@globex.test', 'c0000000-0000-4000-8000-00000000000a', 'member', now()),
  ('new@person.test', 'c0000000-0000-4000-8000-00000000000b', 'member', now() - interval '2 hours'),
  ('new@person.test', 'c0000000-0000-4000-8000-00000000000c', 'member', now() - interval '1 hour');

set local role service_role;
select is(
  public.accept_invites_for('b0000000-0000-4000-8000-000000000001'),
  1,
  'a login already in a company joins a second company that invited it'
);
select is(
  public.accept_invites_for('d0000000-0000-4000-8000-000000000001'),
  2,
  'a newcomer with two open invites joins both companies'
);
reset role;

select results_eq(
  $$ select company_id from public.memberships where user_id = 'b0000000-0000-4000-8000-000000000001' order by company_id $$,
  $$ values ('c0000000-0000-4000-8000-00000000000a'::uuid), ('c0000000-0000-4000-8000-00000000000b'::uuid) $$,
  'the Globex owner is now in Globex and Acme'
);
select results_eq(
  $$ select company_id from public.memberships where user_id = 'd0000000-0000-4000-8000-000000000001' order by company_id $$,
  $$ values ('c0000000-0000-4000-8000-00000000000b'::uuid), ('c0000000-0000-4000-8000-00000000000c'::uuid) $$,
  'the newcomer joined both companies that invited them'
);
select is(
  (select count(*)::int from public.invites
     where email in ('owner@globex.test', 'new@person.test') and status = 'cancelled'),
  0,
  'no invite is cancelled for being a second company'
);
select is(
  (select count(*)::int from public.invites
     where email in ('owner@globex.test', 'new@person.test') and status = 'accepted'),
  3,
  'every open invite is accepted'
);

-- ---------------------------------------------------------------------------------------------
-- 4. Audit log: a signed-in caller can't choose the recorded address.
-- ---------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';
set local request.headers = '{"x-sq-ip":"6.6.6.6","x-forwarded-for":"203.0.113.7, 10.0.0.1"}';
insert into public.invites (email, company_id, role)
  values ('audited@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'viewer');
reset role;

select is(
  (select ip from public.audit_log where action = 'invites.insert'
     and row_id = (select id::text from public.invites where email = 'audited@acme.test')),
  '203.0.113.7',
  'a signed-in caller''s x-sq-ip header is ignored; the gateway''s address is kept'
);
select is(
  (select details ->> 'reported_ip' from public.audit_log where action = 'invites.insert'
     and row_id = (select id::text from public.invites where email = 'audited@acme.test')),
  '6.6.6.6',
  'what the caller claimed is kept, marked as reported'
);

select * from finish();
rollback;
