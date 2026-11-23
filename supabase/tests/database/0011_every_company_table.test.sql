-- S3.6.1 · One company can never reach another's rows, in EVERY company table.
--
-- The other files test each table by name. This one finds the tables itself: every table in
-- `public` with a `company_id` column, plus `companies` (keyed by `id`). So a table added in a
-- later sprint is covered the day it lands, and if it has no Globex row to test against, the
-- second check below fails and names it: add a fixture row for it here.
--
-- People: A-owner and A-viewer in Acme; B-owner in Globex; one staff admin (for break-glass rows).
begin;
select plan(9);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('a0000000-0000-4000-8000-000000000002', 'viewer@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test'),
  ('50000000-0000-4000-8000-000000000001', 'admin@staff.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a', 'viewer'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

insert into public.staff (user_id, role) values ('50000000-0000-4000-8000-000000000001', 'admin');

-- At least one row per company in every company table. Add a line here when a new table lands.
insert into public.invites (email, company_id, role) values
  ('new@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'member'),
  ('new@globex.test', 'c0000000-0000-4000-8000-00000000000b', 'member');
insert into public.break_glass_access (staff_user_id, company_id, reason, expires_at) values
  ('50000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'Support ticket about Acme numbers', now() + interval '1 hour'),
  ('50000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'Support ticket about Globex numbers', now() + interval '1 hour');
insert into public.audit_log (actor_type, action, company_id) values
  ('system', 'test.acme_event', 'c0000000-0000-4000-8000-00000000000a'),
  ('system', 'test.globex_event', 'c0000000-0000-4000-8000-00000000000b');

-- Every company table, found from the catalogue (not from a hand-written list).
create function public.zz_company_tables()
returns table (table_name text, company_column text)
language sql stable
begin atomic
  select c.relname::text, 'id'::text
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and c.relname = 'companies'
  union all
  select c.relname::text, 'company_id'::text
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'company_id' and not a.attisdropped
   where n.nspname = 'public' and c.relkind = 'r' and c.relname not like 'zz\_%';
end;

-- For one company, what the CALLER can do to its rows in each company table: how many they can
-- see and, with try_writes, change and delete. Anything the database refuses outright (no grant,
-- a blocking trigger) counts as 0. Writes happen inside this test's transaction and roll back.
-- Never call it with try_writes as the database owner: that role passes every rule and would
-- really delete the rows the later checks need.
create function public.zz_reach(target uuid, try_writes boolean default true)
returns table (table_name text, visible int, updated int, deleted int)
language plpgsql
as $$
declare
  t record;
begin
  for t in select * from public.zz_company_tables() loop
    table_name := t.table_name;
    visible := 0;
    updated := 0;
    deleted := 0;

    begin
      execute format('select count(*)::int from public.%I where %I = $1', t.table_name, t.company_column)
        into visible using target;
    exception when others then
      visible := 0;
    end;

    if try_writes then
      begin
        execute format(
          'with w as (update public.%I set %I = %I where %I = $1 returning 1) select count(*)::int from w',
          t.table_name, t.company_column, t.company_column, t.company_column
        ) into updated using target;
      exception when others then
        updated := 0;
      end;

      begin
        execute format(
          'with w as (delete from public.%I where %I = $1 returning 1) select count(*)::int from w',
          t.table_name, t.company_column
        ) into deleted using target;
      exception when others then
        deleted := 0;
      end;
    end if;

    return next;
  end loop;
end;
$$;

-- ----- As the database owner: the sweep finds the tables, and every one has rows to test -------

select ok(
  (select array_agg(table_name order by table_name) from public.zz_company_tables())
    @> array['audit_log', 'break_glass_access', 'companies', 'invites', 'memberships'],
  'the sweep finds every company table there is today'
);

select is_empty(
  $$ select t.table_name from public.zz_company_tables() t
      join public.zz_reach('c0000000-0000-4000-8000-00000000000b', false) r using (table_name)
     where r.visible = 0 $$,
  'every company table has a Globex row to test against (a new table needs a fixture row here)'
);

-- ----- Acme's owner ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select ok(
  (select visible from public.zz_reach('c0000000-0000-4000-8000-00000000000a', false) where table_name = 'memberships') > 0,
  'the sweep can see a company''s own rows (so a zero below means blocked, not broken)'
);

select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000b') where visible > 0 $$,
  'Acme''s owner reads none of Globex''s rows, in any company table'
);
select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000b') where updated > 0 $$,
  'Acme''s owner changes none of Globex''s rows, in any company table'
);
select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000b') where deleted > 0 $$,
  'Acme''s owner deletes none of Globex''s rows, in any company table'
);

-- ----- Acme's viewer --------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}';

select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000b')
      where visible > 0 or updated > 0 or deleted > 0 $$,
  'Acme''s viewer can''t read, change or delete any of Globex''s rows'
);

-- ----- Globex's owner, the other way round ------------------------------------------------------
set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000a')
      where visible > 0 or updated > 0 or deleted > 0 $$,
  'Globex''s owner can''t read, change or delete any of Acme''s rows'
);

-- ----- Signed out -------------------------------------------------------------------------------
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000b')
      where visible > 0 or updated > 0 or deleted > 0 $$,
  'a signed-out visitor can''t read, change or delete any company''s rows'
);

select * from finish();
rollback;
