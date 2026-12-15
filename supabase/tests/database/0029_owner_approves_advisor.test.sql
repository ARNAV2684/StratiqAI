-- Security sprint SEC2.E · The owner approves the CFO; either side can end the link (ADR-0107).
-- Acme: Olga the owner, Ada an admin, Max a member, Casey its advisor. Pat is a CFO with a login and no company yet.
begin;
select plan(14);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-0000000000e1', 'olga@acme.test'),
  ('a0000000-0000-4000-8000-0000000000e2', 'ada@acme.test'),
  ('a0000000-0000-4000-8000-0000000000e4', 'max@acme.test'),
  ('cf000000-0000-4000-8000-0000000000e3', 'casey@cfo.test'),
  ('cf000000-0000-4000-8000-0000000000e5', 'pat@cfo.test');

insert into public.companies (id, name) values ('c0000000-0000-4000-8000-00000000000a', 'Acme');
insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-0000000000e1', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('a0000000-0000-4000-8000-0000000000e2', 'c0000000-0000-4000-8000-00000000000a', 'admin'),
  ('a0000000-0000-4000-8000-0000000000e4', 'c0000000-0000-4000-8000-00000000000a', 'member'),
  ('cf000000-0000-4000-8000-0000000000e3', 'c0000000-0000-4000-8000-00000000000a', 'advisor');

-- ----- Asking: only the owner's invite brings a CFO in --------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-0000000000e2","role":"authenticated"}';
select throws_ok(
  $$ insert into public.invites (email, company_id, role)
     values ('pat@cfo.test', 'c0000000-0000-4000-8000-00000000000a', 'advisor') $$,
  '42501', null,
  'an admin can''t invite a CFO'
);

set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-0000000000e1","role":"authenticated"}';
select lives_ok(
  $$ insert into public.invites (email, company_id, role)
     values ('pat@cfo.test', 'c0000000-0000-4000-8000-00000000000a', 'advisor') $$,
  'the owner can invite a CFO: the invite is the approval'
);

set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-0000000000e2","role":"authenticated"}';
update public.invites set status = 'cancelled', cancelled_at = now() where email = 'pat@cfo.test';
reset role;
select is(
  (select status from public.invites where email = 'pat@cfo.test'),
  'pending',
  'an admin can''t cancel the owner''s CFO invite'
);

-- Pat isn't in yet, and can't let himself in.
set local role authenticated;
set local request.jwt.claims = '{"sub":"cf000000-0000-4000-8000-0000000000e5","role":"authenticated"}';
select is(
  (select count(*)::int from public.companies where id = 'c0000000-0000-4000-8000-00000000000a'),
  0,
  'before accepting, the CFO sees nothing of the company'
);
select throws_ok(
  $$ insert into public.memberships (user_id, company_id, role)
     values ('cf000000-0000-4000-8000-0000000000e5', 'c0000000-0000-4000-8000-00000000000a', 'advisor') $$,
  '42501', null,
  'a CFO can''t add himself to a company'
);
reset role;

-- ----- Accepting (server only) -------------------------------------------------------------------
select is(
  public.accept_invites_for('cf000000-0000-4000-8000-0000000000e5'),
  1,
  'the CFO accepts the owner''s invite'
);
select is(
  (select role from public.memberships
    where user_id = 'cf000000-0000-4000-8000-0000000000e5' and company_id = 'c0000000-0000-4000-8000-00000000000a'),
  'advisor',
  'and is the company''s advisor'
);
select is(
  (select count(distinct action)::int from public.audit_log
    where company_id = 'c0000000-0000-4000-8000-00000000000a'
      and action in ('invites.insert', 'invites.update', 'memberships.insert')
      and occurred_at >= now()),
  3,
  'the invite, its acceptance and the new membership are all in the audit log'
);

-- ----- Ending the link ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-0000000000e2","role":"authenticated"}';
delete from public.memberships where user_id = 'cf000000-0000-4000-8000-0000000000e3';
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-0000000000e4","role":"authenticated"}';
delete from public.memberships where user_id = 'cf000000-0000-4000-8000-0000000000e3';
reset role;
select is(
  (select count(*)::int from public.memberships where user_id = 'cf000000-0000-4000-8000-0000000000e3'),
  1,
  'neither an admin nor a member can remove the CFO'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"cf000000-0000-4000-8000-0000000000e3","role":"authenticated"}';
delete from public.memberships where user_id = 'cf000000-0000-4000-8000-0000000000e3';
delete from public.memberships where user_id = 'a0000000-0000-4000-8000-0000000000e4';
select is(
  (select count(*)::int from public.companies where id = 'c0000000-0000-4000-8000-00000000000a'),
  0,
  'the CFO can leave, and sees nothing of the company after'
);
reset role;
select is(
  (select count(*)::int from public.memberships where user_id = 'a0000000-0000-4000-8000-0000000000e4'),
  1,
  'after leaving, the CFO can change nothing there'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-0000000000e1","role":"authenticated"}';
delete from public.memberships where user_id = 'cf000000-0000-4000-8000-0000000000e5';
reset role;
select is(
  (select count(*)::int from public.memberships where user_id = 'cf000000-0000-4000-8000-0000000000e5'),
  0,
  'the owner can remove the CFO'
);
select is(
  (select count(*)::int from public.audit_log
    where company_id = 'c0000000-0000-4000-8000-00000000000a' and action = 'memberships.delete'
      and occurred_at >= now()),
  2,
  'both ends of the link are in the audit log'
);
select is(
  (select count(*)::int from public.memberships where user_id = 'a0000000-0000-4000-8000-0000000000e1'),
  1,
  'the owner is untouched'
);

select * from finish();
rollback;
