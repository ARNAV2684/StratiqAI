-- 0001 · Extensions and conventions (S1.2.2, S1.2.3)
--
-- Conventions for every later migration:
--   * App tables live in `public`, named by area with a prefix:
--       (none)      accounts: companies, profiles, memberships, staff, leads, invites, audit_log
--       billing_    StratiqAI's own billing (never the client's Stripe data)
--       raw_ / qb_ / stripe_   data in: raw copies and cleaned rows
--       engine_     saved engine runs and results
--       ai_         conversations, messages, memories
--   * Helper functions that must bypass RLS live in `private` (not exposed through the API).
--   * Every table has row-level security on. The event trigger below switches it on for any new
--     table in `public`, and `pnpm db:check-rls` fails the build if one is ever missing.
--   * Deletes are marked (`deleted_at`), not erased, on data tables. Money is stored in cents (bigint).

create extension if not exists pgcrypto with schema extensions;
create extension if not exists vector with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

-- RLS on by default: any table created in `public` gets row-level security switched on.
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
  end loop;
end;
$$;

drop event trigger if exists enable_rls_on_new_tables;
create event trigger enable_rls_on_new_tables
  on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function private.enable_rls_on_new_tables();

-- Shared trigger: keep `updated_at` current.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- The check used by `pnpm db:check-rls` and by the database tests.
create or replace function private.tables_without_rls()
returns table (table_name text)
language sql
stable
set search_path = ''
as $$
  select c.relname::text
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and not c.relrowsecurity
  order by 1;
$$;
