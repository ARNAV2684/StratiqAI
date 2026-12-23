-- Security sprint SEC3.C · A lost phone: the server ends every sign-in of one person, and only the server can.
begin;
select plan(7);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000331', 'olga@acme.test'),
  ('a0000000-0000-4000-8000-000000000332', 'mia@acme.test');
insert into auth.sessions (id, user_id, created_at, updated_at) values
  ('5e000000-0000-4000-8000-000000000331', 'a0000000-0000-4000-8000-000000000331', now(), now()),
  ('5e000000-0000-4000-8000-000000000332', 'a0000000-0000-4000-8000-000000000331', now(), now()),
  ('5e000000-0000-4000-8000-000000000333', 'a0000000-0000-4000-8000-000000000332', now(), now());

select ok(
  not has_function_privilege('anon', 'public.end_sign_ins(uuid)', 'execute'),
  'a visitor can''t end sign-ins'
);
select ok(
  not has_function_privilege('authenticated', 'public.end_sign_ins(uuid)', 'execute'),
  'nor can a signed-in person'
);

set local role authenticated;
select throws_ok(
  $$ select public.end_sign_ins('a0000000-0000-4000-8000-000000000331') $$, '42501', null, 'and trying is refused'
);
reset role;

set local role service_role;
select is(public.end_sign_ins('a0000000-0000-4000-8000-000000000331'), 2, 'the server ends both of Olga''s');
select is(public.end_sign_ins('a0000000-0000-4000-8000-000000000331'), 0, 'a second time there is nothing left');
reset role;

select is(
  (select count(*)::int from auth.sessions where user_id = 'a0000000-0000-4000-8000-000000000331'), 0,
  'Olga is signed out everywhere'
);
select is(
  (select count(*)::int from auth.sessions where user_id = 'a0000000-0000-4000-8000-000000000332'), 1,
  'and Mia is still signed in'
);

select * from finish();
rollback;
