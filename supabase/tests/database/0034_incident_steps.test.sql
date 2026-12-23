-- Security sprint SEC5.D · The emergency steps of docs/runbooks/incidents.md, run as written: lock one person out,
-- sign everyone out, read what someone did, let them back in. Priya is the CFO of Acme and Globex, Olga owns Acme,
-- Sam is on our team and has Acme's numbers open.
begin;
select plan(25);

-- The runbook's SQL, word for word (scripts/docs/keys-and-incidents.test.mjs keeps the two the same).
create temp table runbook (step text primary key, sql text not null);
insert into runbook values ('lock', $runbook$
do $$
declare
  v_person uuid := '<their user id>';
  v_email text := '<their email>';
  v_incident text := '<incident number>';
  v_companies jsonb;
  v_team text;
begin
  if not exists (select 1 from public.profiles where id = v_person and lower(email) = lower(v_email)) then
    raise exception 'No person has this id and this email together. Nothing was changed.';
  end if;
  if exists (select 1 from auth.users where id = v_person and banned_until > now()) then
    raise exception 'This person is already locked out. Nothing was changed.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('company', company_id, 'role', role)), '[]') into v_companies
    from public.memberships where user_id = v_person;
  select role into v_team from public.staff where user_id = v_person and active;
  perform public.audit_event('auth.locked_out', 'profiles', v_person::text, null,
    jsonb_build_object('incident', v_incident, 'companies', v_companies, 'team', v_team));
  update auth.users set banned_until = now() + interval '100 years' where id = v_person;
  perform public.end_sign_ins(v_person);
  update public.break_glass_access set closed_at = now()
   where staff_user_id = v_person and closed_at is null and expires_at > now();
  update public.staff set active = false where user_id = v_person;
  delete from public.memberships where user_id = v_person;
end;
$$
$runbook$);
insert into runbook values ('everyone', $runbook$
do $$
declare
  v_incident text := '<incident number>';
  v_ended integer;
  v_closed integer;
begin
  delete from auth.sessions;
  get diagnostics v_ended = row_count;
  update public.break_glass_access set closed_at = now() where closed_at is null and expires_at > now();
  get diagnostics v_closed = row_count;
  perform public.audit_event('auth.everyone_signed_out', null, null, null,
    jsonb_build_object('incident', v_incident, 'sign_ins', v_ended, 'break_glass', v_closed));
end;
$$
$runbook$);
insert into runbook values ('unlock', $runbook$
do $$
declare
  v_person uuid := '<their user id>';
  v_incident text := '<incident number>';
  v_lock jsonb;
begin
  select details into v_lock from public.audit_log
   where action = 'auth.locked_out' and row_id = v_person::text and details ->> 'incident' = v_incident
   order by id desc limit 1;
  if v_lock is null or not exists (select 1 from auth.users where id = v_person and banned_until > now()) then
    raise exception 'This person is not locked out under this incident. Nothing was changed.';
  end if;
  insert into public.memberships (user_id, company_id, role)
    select v_person, (c ->> 'company')::uuid, c ->> 'role'
      from jsonb_array_elements(v_lock -> 'companies') c
      join public.companies k on k.id = (c ->> 'company')::uuid
    on conflict (user_id, company_id) do nothing;
  update public.staff set active = true where user_id = v_person and v_lock ->> 'team' is not null;
  update auth.users set banned_until = null where id = v_person;
  perform public.audit_event('auth.let_back_in', 'profiles', v_person::text, null,
    jsonb_build_object('incident', v_incident));
end;
$$
$runbook$);
insert into runbook values ('trace', $runbook$
select occurred_at, action, table_name, row_id, company_id, details, ip, user_agent
  from public.audit_log
 where (actor_id = '<their user id>' or row_id = '<their user id>')
   and occurred_at > now() - interval '30 days'
 order by occurred_at, id
$runbook$);

create function pg_temp.runbook(p_step text, p_person text default '', p_email text default '', p_incident text default 'I-1')
returns text language sql as $f$
  select replace(replace(replace(sql,
      '<their user id>', p_person),
      '<their email>', p_email),
      '<incident number>', p_incident)
    from runbook where step = p_step
$f$;

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000341', 'olga@acme.test'),
  ('a0000000-0000-4000-8000-000000000342', 'priya@cfo.test'),
  ('a0000000-0000-4000-8000-000000000343', 'sam@staff.test');
insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-000000000341', 'Acme'),
  ('c0000000-0000-4000-8000-000000000342', 'Globex');
insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000341', 'c0000000-0000-4000-8000-000000000341', 'owner'),
  ('a0000000-0000-4000-8000-000000000342', 'c0000000-0000-4000-8000-000000000341', 'advisor'),
  ('a0000000-0000-4000-8000-000000000342', 'c0000000-0000-4000-8000-000000000342', 'viewer');
insert into public.staff (user_id, role) values ('a0000000-0000-4000-8000-000000000343', 'support');
insert into public.break_glass_access (staff_user_id, company_id, reason, expires_at) values
  ('a0000000-0000-4000-8000-000000000343', 'c0000000-0000-4000-8000-000000000341', 'Support ticket about Acme', now() + interval '1 hour');
insert into auth.sessions (id, user_id, created_at, updated_at) values
  ('5e000000-0000-4000-8000-000000000341', 'a0000000-0000-4000-8000-000000000341', now(), now()),
  ('5e000000-0000-4000-8000-000000000342', 'a0000000-0000-4000-8000-000000000342', now(), now()),
  ('5e000000-0000-4000-8000-000000000343', 'a0000000-0000-4000-8000-000000000342', now(), now()),
  ('5e000000-0000-4000-8000-000000000344', 'a0000000-0000-4000-8000-000000000343', now(), now());
insert into public.qb_accounts (company_id, id, source_id, currency, name, fully_qualified_name, account_type, cash_flow_class)
  values ('c0000000-0000-4000-8000-000000000341', 'qb:account:1', '1', 'usd', 'Checking', 'Checking', 'Bank', 'cash');

-- What a person reads of Acme's books with the sign-in they already have.
create function pg_temp.books_seen(p_person text) returns bigint language plpgsql as $f$
declare v_seen bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_person, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_seen from public.qb_accounts where company_id = 'c0000000-0000-4000-8000-000000000341';
  reset role;
  perform set_config('request.jwt.claims', '', true);
  return v_seen;
end;
$f$;
create function pg_temp.sign_ins(p_person text) returns bigint language sql as $f$
  select count(*) from auth.sessions where user_id = p_person::uuid
$f$;

-- ----- Lock one person out -------------------------------------------------------------------------
select is(pg_temp.books_seen('a0000000-0000-4000-8000-000000000342'), 1::bigint, 'Priya reads Acme''s books');
select throws_ok(
  pg_temp.runbook('lock', 'a0000000-0000-4000-8000-000000000342', 'olga@acme.test'),
  'P0001', 'No person has this id and this email together. Nothing was changed.',
  'an id and an email that don''t belong together lock nobody out'
);
select is(pg_temp.sign_ins('a0000000-0000-4000-8000-000000000342'), 2::bigint, 'and she is still signed in');
select throws_ok(
  pg_temp.runbook('unlock', 'a0000000-0000-4000-8000-000000000342'),
  'P0001', 'This person is not locked out under this incident. Nothing was changed.',
  'someone who isn''t locked out can''t be let back in'
);

select lives_ok(pg_temp.runbook('lock', 'a0000000-0000-4000-8000-000000000342', 'Priya@CFO.test'), 'Priya is locked out');
select ok(
  (select banned_until > now() + interval '1 year' from auth.users where id = 'a0000000-0000-4000-8000-000000000342'),
  'she can''t sign in again'
);
select is(pg_temp.sign_ins('a0000000-0000-4000-8000-000000000342'), 0::bigint, 'every sign-in she had is over');
select is(pg_temp.books_seen('a0000000-0000-4000-8000-000000000342'), 0::bigint,
  'and a copied sign-in reads nothing, at once');
select is(pg_temp.books_seen('a0000000-0000-4000-8000-000000000341'), 1::bigint, 'Olga still reads Acme''s books');
select is(pg_temp.sign_ins('a0000000-0000-4000-8000-000000000341'), 1::bigint, 'and is still signed in');
select throws_ok(
  pg_temp.runbook('lock', 'a0000000-0000-4000-8000-000000000342', 'priya@cfo.test', 'I-2'),
  'P0001', 'This person is already locked out. Nothing was changed.',
  'a second lock can''t overwrite the roles the first one kept'
);

select is(pg_temp.books_seen('a0000000-0000-4000-8000-000000000343'), 1::bigint, 'Sam has Acme''s numbers open');
select lives_ok(pg_temp.runbook('lock', 'a0000000-0000-4000-8000-000000000343', 'sam@staff.test'), 'Sam is locked out');
select is(pg_temp.books_seen('a0000000-0000-4000-8000-000000000343'), 0::bigint, 'and sees no client''s numbers');
select ok(
  not (select active from public.staff where user_id = 'a0000000-0000-4000-8000-000000000343')
  and not exists (select 1 from public.break_glass_access where closed_at is null),
  'he is off the team, and what he had open is closed'
);

-- ----- Read what someone did -----------------------------------------------------------------------
create function pg_temp.trace(p_person text)
returns table (occurred_at timestamptz, action text, table_name text, row_id text, company_id uuid, details jsonb,
               ip text, user_agent text)
language plpgsql as $f$
begin
  return query execute pg_temp.runbook('trace', p_person);
end;
$f$;
select is(
  (select details from pg_temp.trace('a0000000-0000-4000-8000-000000000342') where action = 'auth.locked_out')
    ->> 'incident',
  'I-1', 'the trace shows the lock and its incident'
);

-- ----- Let someone back in -------------------------------------------------------------------------
select throws_ok(
  pg_temp.runbook('unlock', 'a0000000-0000-4000-8000-000000000342', '', 'I-9'),
  'P0001', 'This person is not locked out under this incident. Nothing was changed.',
  'the wrong incident number lets nobody in'
);
select lives_ok(pg_temp.runbook('unlock', 'a0000000-0000-4000-8000-000000000342'), 'Priya is let back in');
select results_eq(
  $$ select c.name, m.role from public.memberships m join public.companies c on c.id = m.company_id
      where m.user_id = 'a0000000-0000-4000-8000-000000000342' order by c.name $$,
  $$ values ('Acme', 'advisor'), ('Globex', 'viewer') $$,
  'with both companies, in the roles she had'
);
select ok(
  (select banned_until is null from auth.users where id = 'a0000000-0000-4000-8000-000000000342')
  and not exists (select 1 from public.staff where user_id = 'a0000000-0000-4000-8000-000000000342'),
  'she can sign in, and is not on our team'
);
select lives_ok(pg_temp.runbook('unlock', 'a0000000-0000-4000-8000-000000000343'), 'Sam is let back in');
select ok(
  (select active from public.staff where user_id = 'a0000000-0000-4000-8000-000000000343'), 'and is on the team again'
);

-- ----- Sign everyone out ---------------------------------------------------------------------------
insert into auth.sessions (id, user_id, created_at, updated_at) values
  ('5e000000-0000-4000-8000-000000000345', 'a0000000-0000-4000-8000-000000000343', now(), now());
insert into public.break_glass_access (staff_user_id, company_id, reason, expires_at) values
  ('a0000000-0000-4000-8000-000000000343', 'c0000000-0000-4000-8000-000000000342', 'Support ticket about Globex', now() + interval '1 hour');
select lives_ok(pg_temp.runbook('everyone', '', '', 'I-3'), 'everyone is signed out');
select ok(
  not exists (select 1 from auth.sessions)
  and not exists (select 1 from public.break_glass_access where closed_at is null and expires_at > now()),
  'no sign-in is left, and no client''s numbers are open'
);
select is(
  (select details from public.audit_log where action = 'auth.everyone_signed_out'),
  '{"incident": "I-3", "sign_ins": 2, "break_glass": 1}'::jsonb,
  'the audit log says so, with how many'
);

select * from finish();
rollback;
