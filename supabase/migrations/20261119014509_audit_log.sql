-- S3.1.7 · The audit log: who, what, which row, when, from where.
--
--   * Append-only. A trigger refuses UPDATE, DELETE and TRUNCATE for every role, including the
--     server's own key. (Only a database superuser who disables the trigger could get past it.)
--   * Every write to an accounts table is logged by a row trigger, so no code path can forget.
--   * It records which fields changed, and the before/after of status-like fields. It never stores
--     names, emails, notes or any financial value.
--   * `private.write_audit(...)` logs events that are not a row change (for example a break-glass
--     access). The server reaches it through `public.audit_event(...)`, service role only.

create table public.audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  -- Who. Null for the system (migrations, jobs with no person behind them).
  actor_id uuid,
  actor_type text not null check (actor_type in ('user', 'staff', 'service', 'system')),
  -- What, as `table.verb` or `area.event`: `leads.update`, `invites.insert`, `break_glass.opened`.
  action text not null check (char_length(action) between 3 and 80),
  -- Which row.
  table_name text check (table_name is null or char_length(table_name) <= 63),
  row_id text check (row_id is null or char_length(row_id) <= 80),
  company_id uuid,
  details jsonb not null default '{}'::jsonb,
  -- From where.
  ip text check (ip is null or char_length(ip) <= 64),
  user_agent text check (user_agent is null or char_length(user_agent) <= 300)
);

comment on table public.audit_log is 'Append-only record of every change. No personal or financial values.';

create index audit_log_company_idx on public.audit_log (company_id, occurred_at desc);
create index audit_log_row_idx on public.audit_log (table_name, row_id, occurred_at desc);
create index audit_log_actor_idx on public.audit_log (actor_id, occurred_at desc);

create or replace function private.audit_log_is_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'the audit log is append-only: % is not allowed', tg_op
    using errcode = '42501';
end;
$$;

create trigger audit_log_no_update_or_delete
  before update or delete on public.audit_log
  for each row execute function private.audit_log_is_append_only();

create trigger audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function private.audit_log_is_append_only();

-- A header of the API request that caused this statement, or null outside a request.
create or replace function private.request_header(p_name text)
returns text
language sql
stable
set search_path = ''
as $$
  select nullif(
    (nullif(current_setting('request.headers', true), '')::jsonb) ->> p_name,
    ''
  );
$$;

create or replace function private.write_audit(
  p_action text,
  p_table_name text default null,
  p_row_id text default null,
  p_company_id uuid default null,
  p_details jsonb default '{}'::jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text := (select auth.role());
  v_actor uuid := v_uid;
  v_actor_type text;
  v_header_actor text;
  v_id bigint;
begin
  if v_uid is not null then
    v_actor_type := case when private.is_staff() then 'staff' else 'user' end;
  elsif v_role = 'service_role' then
    -- The server acting for a signed-in person says who, in a header only it can set.
    v_actor_type := 'service';
    v_header_actor := private.request_header('x-sq-actor');
    if v_header_actor ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_actor := v_header_actor::uuid;
    end if;
  else
    v_actor_type := 'system';
  end if;

  insert into public.audit_log (actor_id, actor_type, action, table_name, row_id, company_id, details, ip, user_agent)
  values (
    v_actor,
    v_actor_type,
    left(p_action, 80),
    left(p_table_name, 63),
    left(p_row_id, 80),
    p_company_id,
    coalesce(p_details, '{}'::jsonb),
    left(coalesce(
      private.request_header('x-sq-ip'),
      nullif(btrim(split_part(coalesce(private.request_header('x-forwarded-for'), ''), ',', 1)), '')
    ), 64),
    left(coalesce(private.request_header('x-sq-user-agent'), private.request_header('user-agent')), 300)
  )
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function private.request_header(text) from public;
revoke all on function private.write_audit(text, text, text, uuid, jsonb) from public;
grant execute on function private.request_header(text) to authenticated, service_role;
grant execute on function private.write_audit(text, text, text, uuid, jsonb) to service_role;

-- The row trigger: one audit entry per insert, update or delete.
create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  v_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_changed text[] := '{}';
  v_details jsonb := '{}'::jsonb;
  v_company uuid;
  v_key text;
begin
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(n.key order by n.key), '{}')
      into v_changed
      from jsonb_each(v_new) as n
      where n.key <> 'updated_at'
        and n.value is distinct from (v_old -> n.key);
    if cardinality(v_changed) = 0 then
      return new;
    end if;
    v_details := jsonb_build_object('changed', to_jsonb(v_changed));
  end if;

  -- Before and after for the fields that describe state. Never names, emails or free text.
  foreach v_key in array array['status', 'role', 'active', 'plan_code', 'is_test'] loop
    if v_row ? v_key and (tg_op <> 'UPDATE' or v_key = any (v_changed)) then
      v_details := v_details || jsonb_build_object(
        v_key,
        case tg_op
          when 'UPDATE' then jsonb_build_object('from', v_old -> v_key, 'to', v_new -> v_key)
          else v_row -> v_key
        end
      );
    end if;
  end loop;

  v_company := case
    when tg_table_name = 'companies' then (v_row ->> 'id')::uuid
    else nullif(v_row ->> 'company_id', '')::uuid
  end;

  perform private.write_audit(
    tg_table_name || '.' || lower(tg_op),
    tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'user_id'),
    v_company,
    v_details
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function private.audit_row_change() from public;

create trigger companies_audit after insert or update or delete on public.companies
  for each row execute function private.audit_row_change();
create trigger profiles_audit after insert or update or delete on public.profiles
  for each row execute function private.audit_row_change();
create trigger memberships_audit after insert or update or delete on public.memberships
  for each row execute function private.audit_row_change();
create trigger staff_audit after insert or update or delete on public.staff
  for each row execute function private.audit_row_change();
create trigger leads_audit after insert or update or delete on public.leads
  for each row execute function private.audit_row_change();
create trigger invites_audit after insert or update or delete on public.invites
  for each row execute function private.audit_row_change();

-- The server logs events that are not a row change (sign-in, an email sent). Service role only.
create or replace function public.audit_event(
  p_action text,
  p_table_name text default null,
  p_row_id text default null,
  p_company_id uuid default null,
  p_details jsonb default '{}'::jsonb
)
returns bigint
language sql
security definer
set search_path = ''
as $$
  select private.write_audit(p_action, p_table_name, p_row_id, p_company_id, p_details);
$$;

revoke all on function public.audit_event(text, text, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.audit_event(text, text, text, uuid, jsonb) to service_role;

-- Reading the log: staff admins see everything; a company's owner and admins see their company's rows.
revoke all on public.audit_log from anon, authenticated, service_role;
grant select on public.audit_log to authenticated;
grant select, insert on public.audit_log to service_role;

create policy audit_log_select_staff_admin on public.audit_log
  for select to authenticated
  using (private.is_staff('admin'));

create policy audit_log_select_company_admin on public.audit_log
  for select to authenticated
  using (company_id is not null and private.has_role(company_id, 'admin'));
