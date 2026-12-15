-- Security sprint SEC2.A · One login in several companies (ADR-0106).
-- People: Casey, a fractional CFO, admin in Acme and viewer in Globex; Ivy, the owner of Initech.
-- Each company stays its own tenant: Casey sees Acme and Globex, nothing of Initech, and has in each
-- company exactly the rights of the role held there. Removing Casey from Globex ends Globex at once.
begin;
select plan(14);

insert into auth.users (id, email) values
  ('cf000000-0000-4000-8000-000000000001', 'casey@cfo.test'),
  ('f0000000-0000-4000-8000-000000000001', 'ivy@initech.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex'),
  ('c0000000-0000-4000-8000-00000000000c', 'Initech');

insert into public.memberships (user_id, company_id, role) values
  ('cf000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'admin'),
  ('cf000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'viewer'),
  ('f0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000c', 'owner');

insert into public.invites (id, email, company_id, role) values
  ('17170000-0000-4000-8000-0000000000c1', 'someone@initech.test', 'c0000000-0000-4000-8000-00000000000c', 'member');

-- ----- Casey ----------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"cf000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select name from public.companies order by name $$,
  $$ values ('Acme'), ('Globex') $$,
  'Casey sees the two companies she belongs to, and not Initech'
);
select is(
  (select count(*)::int from public.memberships where company_id = 'c0000000-0000-4000-8000-00000000000c'),
  0,
  'Casey sees nobody in Initech'
);
select is(
  (select count(*)::int from public.invites where company_id = 'c0000000-0000-4000-8000-00000000000c'),
  0,
  'Casey sees none of Initech''s invites'
);
select is(
  (select count(*)::int from public.memberships where user_id = 'cf000000-0000-4000-8000-000000000001'),
  2,
  'Casey sees both of her own memberships'
);

-- Rights follow the role held in each company.
select lives_ok(
  $$ insert into public.invites (email, company_id, role)
     values ('analyst@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'member') $$,
  'as Acme''s admin, Casey can invite a member to Acme'
);
select throws_ok(
  $$ insert into public.invites (email, company_id, role)
     values ('analyst@globex.test', 'c0000000-0000-4000-8000-00000000000b', 'member') $$,
  '42501', null,
  'as Globex''s viewer, Casey can''t invite anyone to Globex'
);
select throws_ok(
  $$ insert into public.invites (email, company_id, role)
     values ('analyst@initech.test', 'c0000000-0000-4000-8000-00000000000c', 'member') $$,
  '42501', null,
  'Casey can''t invite anyone to Initech'
);

update public.companies set name = 'Globex (renamed by Casey)' where id = 'c0000000-0000-4000-8000-00000000000b';
update public.companies set name = 'Initech (renamed by Casey)' where id = 'c0000000-0000-4000-8000-00000000000c';
update public.companies set website = 'https://acme.test' where id = 'c0000000-0000-4000-8000-00000000000a';
reset role;

select is(
  (select name from public.companies where id = 'c0000000-0000-4000-8000-00000000000b'),
  'Globex',
  'a viewer''s edit to Globex changes nothing'
);
select is(
  (select name from public.companies where id = 'c0000000-0000-4000-8000-00000000000c'),
  'Initech',
  'an edit to Initech by an outsider changes nothing'
);
select is(
  (select website from public.companies where id = 'c0000000-0000-4000-8000-00000000000a'),
  'https://acme.test',
  'as Acme''s admin, Casey can edit Acme'
);

-- ----- Ivy, Initech's owner, sees nothing of Casey's clients -----------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"f0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select results_eq(
  $$ select name from public.companies order by name $$,
  $$ values ('Initech') $$,
  'Initech''s owner sees only Initech'
);
reset role;

-- ----- Casey leaves Globex: Globex is gone at once, Acme is untouched ----------------------------
delete from public.memberships
  where user_id = 'cf000000-0000-4000-8000-000000000001' and company_id = 'c0000000-0000-4000-8000-00000000000b';

set local role authenticated;
set local request.jwt.claims = '{"sub":"cf000000-0000-4000-8000-000000000001","role":"authenticated"}';
select results_eq(
  $$ select name from public.companies order by name $$,
  $$ values ('Acme') $$,
  'after leaving Globex, Casey sees only Acme, on her very next query'
);
select is(
  (select count(*)::int from public.memberships where company_id = 'c0000000-0000-4000-8000-00000000000b'),
  0,
  'after leaving Globex, Casey sees nobody there'
);
select is(
  (select count(*)::int from public.invites where company_id = 'c0000000-0000-4000-8000-00000000000a'),
  1,
  'Acme is untouched: Casey still sees the invite she sent'
);
reset role;

select * from finish();
rollback;
