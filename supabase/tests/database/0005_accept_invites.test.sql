-- S3.2.2 · Accepting invites: only the server can run it, it uses the login's own email, and it
-- respects cancelled and expired invites.
begin;
select plan(11);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'founder@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'other@globex.test');
insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex'),
  ('c0000000-0000-4000-8000-00000000000c', 'Initech'),
  ('c0000000-0000-4000-8000-00000000000d', 'Umbrella');
insert into public.invites (email, company_id, role, status, expires_at) values
  ('founder@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'owner', 'pending', now() + interval '7 days'),
  ('founder@acme.test', 'c0000000-0000-4000-8000-00000000000c', 'member', 'cancelled', now() + interval '7 days'),
  ('founder@acme.test', 'c0000000-0000-4000-8000-00000000000d', 'member', 'pending', now() - interval '1 minute'),
  ('someone-else@acme.test', 'c0000000-0000-4000-8000-00000000000b', 'owner', 'pending', now() + interval '7 days');

select ok(
  not has_function_privilege('authenticated', 'public.accept_invites_for(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.accept_invites_for(uuid)', 'execute'),
  'accepting invites is not executable by signed-in or signed-out API callers'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.accept_invites_for('a0000000-0000-4000-8000-000000000001') $$,
  '42501',
  null,
  'a signed-in person can''t accept invites, their own or anyone else''s, through the API'
);
reset role;

set local role service_role;
select is(public.accept_invites_for('a0000000-0000-4000-8000-000000000001'), 1, 'the server accepts the one open invite for that login');
select is(public.accept_invites_for('a0000000-0000-4000-8000-000000000001'), 0, 'running it again does nothing');
select is(public.accept_invites_for('b0000000-0000-4000-8000-000000000001'), 0, 'a login with no invite gets nothing');
select is(public.accept_invites_for('99999999-0000-4000-8000-000000000009'), 0, 'an unknown login gets nothing');
reset role;

select results_eq(
  $$ select company_id, role from public.memberships where user_id = 'a0000000-0000-4000-8000-000000000001' $$,
  $$ values ('c0000000-0000-4000-8000-00000000000a'::uuid, 'owner') $$,
  'the membership matches the invite: that company, that role, and no other'
);
select is(
  (select status from public.invites where company_id = 'c0000000-0000-4000-8000-00000000000a'),
  'accepted',
  'the invite is marked accepted'
);
select is(
  (select status from public.invites where company_id = 'c0000000-0000-4000-8000-00000000000d'),
  'expired',
  'an invite past its date is marked expired, not accepted'
);
select is(
  (select status from public.companies where id = 'c0000000-0000-4000-8000-00000000000a'),
  'onboarding',
  'the first person in moves the company from invited to onboarding'
);
select is(
  (select count(*)::int from public.memberships where company_id = 'c0000000-0000-4000-8000-00000000000b'),
  0,
  'an invite for a different address is untouched'
);

select * from finish();
rollback;
