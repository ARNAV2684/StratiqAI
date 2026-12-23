-- Security sprint SEC3.B · Two-step sign-in, held by the database itself (ADR-0109).
--
-- One extra rule sits on top of every table's own rules: a signed-in person gets nothing until their sign-in
-- is complete. The app asks for the code on every page and route already (`getSession`); this makes a route
-- that forgets, or a call straight to the database, come back empty.
--
--   * A phone is set up: the code must have been typed in this sign-in (`aal2` in the signed token). Always.
--   * No phone is set up: fine, unless the switch below is on and the person is an owner, an admin or an
--     advisor of any company, or active StratiqAI staff.
--
-- The switch starts off, so this migration asks nobody to set anything up. Turning it on, and back off:
--   update private.security_settings set two_step_required = true;
-- (docs/runbooks/production.md). The server's own key and the jobs don't pass through these rules.

-- ----- The switch -------------------------------------------------------------------------------------
create table private.security_settings (
  one boolean primary key default true check (one),
  two_step_required boolean not null default false
);
insert into private.security_settings default values;
revoke all on private.security_settings from public, anon, authenticated, service_role;

-- ----- The checks -------------------------------------------------------------------------------------
create function private.must_use_two_step()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select s.two_step_required from private.security_settings s)
    and (
      private.is_staff()
      or exists (
        select 1 from public.memberships m
        where m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'advisor')
      )
    );
$$;

create function private.two_step_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (
      select 1 from auth.mfa_factors f
      where f.user_id = (select auth.uid()) and f.status = 'verified'
    ) then coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    else not private.must_use_two_step()
  end;
$$;
revoke all on function private.must_use_two_step() from public;
revoke all on function private.two_step_ok() from public;
grant execute on function private.must_use_two_step() to authenticated, service_role;
grant execute on function private.two_step_ok() to authenticated, service_role;

-- What the app asks, for the person signed in: must you have a phone set up? It answers about the caller
-- only. The body is resolved here, once, because a signed-in person can't look inside `private` by name.
create function public.two_step_required()
returns boolean
language sql
stable
security invoker
set search_path = ''
return private.must_use_two_step();
revoke all on function public.two_step_required() from public, anon;
grant execute on function public.two_step_required() to authenticated;

-- ----- On every table, now and later ------------------------------------------------------------------
-- Restrictive: it can only take away. `(select …)` runs it once for a query, not once for a row.
create function private.add_two_step_policy(p_table regclass)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_policy where polrelid = p_table and polname = 'two_step') then
    execute format(
      'create policy two_step on %s as restrictive for all to authenticated using ((select private.two_step_ok()))',
      p_table
    );
  end if;
end;
$$;
revoke all on function private.add_two_step_policy(regclass) from public;

do $$
declare
  t regclass;
begin
  for t in
    select c.oid::regclass
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
  loop
    perform private.add_two_step_policy(t);
  end loop;
end;
$$;

-- New tables: row-level security on, as before, and now the two-step rule too.
create or replace function private.enable_rls_on_new_tables()
returns event_trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  obj record;
begin
  for obj in
    select * from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table', 'partitioned table')
      and schema_name = 'public'
  loop
    execute format('alter table %s enable row level security', obj.object_identity);
    perform private.add_two_step_policy(obj.objid);
  end loop;
end;
$$;
