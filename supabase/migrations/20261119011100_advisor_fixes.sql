-- Fixes for the Supabase advisors' findings on the S3.1 migrations (20 Nov 2026).
--
-- Security (`authenticated_security_definer_function_executable`):
--   No SECURITY DEFINER function in `public` is callable by a signed-in person any more.
--   `open_break_glass` and `close_break_glass` are now callable by the service role only, and take
--   the acting staff member as an explicit argument (as `accept_invites_for` already does). The server calls
--   them with its own key, after it has checked the caller's session (and staff role).
-- Performance:
--   * indexes on the five foreign keys that had none
--   * one permissive policy per table, role and action (twelve overlapping pairs merged)

-- ---------------------------------------------------------------------------------------------
-- The audit helper takes an explicit actor, for calls the server makes on someone's behalf.
-- ---------------------------------------------------------------------------------------------
drop function private.write_audit(text, text, text, uuid, jsonb);

create function private.write_audit(
  p_action text,
  p_table_name text default null,
  p_row_id text default null,
  p_company_id uuid default null,
  p_details jsonb default '{}'::jsonb,
  p_actor_id uuid default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text := (select auth.role());
  v_actor uuid := coalesce(v_uid, p_actor_id);
  v_actor_type text;
  v_header_actor text;
  v_id bigint;
begin
  if v_uid is not null then
    v_actor_type := case when private.is_staff() then 'staff' else 'user' end;
  elsif v_role = 'service_role' then
    -- The server acting for a signed-in person says who: as an argument, or in a header only it can set.
    v_actor_type := 'service';
    if v_actor is null then
      v_header_actor := private.request_header('x-sq-actor');
      if v_header_actor ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        v_actor := v_header_actor::uuid;
      end if;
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

revoke all on function private.write_audit(text, text, text, uuid, jsonb, uuid) from public;
grant execute on function private.write_audit(text, text, text, uuid, jsonb, uuid) to service_role;

-- ---------------------------------------------------------------------------------------------
-- Break-glass: service role only, with the acting staff member as an argument.
-- ---------------------------------------------------------------------------------------------
drop function public.open_break_glass(uuid, text, integer);
drop function public.close_break_glass(uuid);

create function public.open_break_glass(
  p_staff_user_id uuid,
  p_company_id uuid,
  p_reason text,
  p_minutes integer default 60
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_minutes integer := least(greatest(coalesce(p_minutes, 60), 5), 240);
begin
  -- The server has already checked the session. Checked again here, so a mistake there can't open access.
  if not exists (
    select 1 from public.staff s
    where s.user_id = p_staff_user_id and s.active and s.role in ('admin', 'support')
  ) then
    raise exception 'only StratiqAI admin or support staff can open break-glass access'
      using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 10 then
    raise exception 'a reason of at least 10 characters is required'
      using errcode = '22023';
  end if;
  if not exists (select 1 from public.companies c where c.id = p_company_id) then
    raise exception 'company not found' using errcode = 'P0002';
  end if;

  insert into public.break_glass_access (staff_user_id, company_id, reason, expires_at)
  values (p_staff_user_id, p_company_id, btrim(p_reason), now() + make_interval(mins => v_minutes))
  returning id into v_id;

  perform private.write_audit(
    'break_glass.opened',
    'break_glass_access',
    v_id::text,
    p_company_id,
    jsonb_build_object('reason', btrim(p_reason), 'minutes', v_minutes),
    p_staff_user_id
  );
  return v_id;
end;
$$;

create function public.close_break_glass(p_staff_user_id uuid, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.break_glass_access%rowtype;
begin
  select * into v_row from public.break_glass_access b where b.id = p_id;
  if not found then
    return false;
  end if;
  if not exists (
    select 1 from public.staff s
    where s.user_id = p_staff_user_id and s.active
      and (s.user_id = v_row.staff_user_id or s.role = 'admin')
  ) then
    raise exception 'not allowed to close this access' using errcode = '42501';
  end if;
  if v_row.closed_at is not null then
    return false;
  end if;
  update public.break_glass_access set closed_at = now() where id = p_id;
  perform private.write_audit(
    'break_glass.closed', 'break_glass_access', p_id::text, v_row.company_id, '{}'::jsonb, p_staff_user_id
  );
  return true;
end;
$$;

revoke all on function public.open_break_glass(uuid, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.close_break_glass(uuid, uuid) from public, anon, authenticated;
grant execute on function public.open_break_glass(uuid, uuid, text, integer) to service_role;
grant execute on function public.close_break_glass(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------------------------
-- Indexes on foreign keys that had none.
-- ---------------------------------------------------------------------------------------------
create index if not exists break_glass_access_company_id_idx on public.break_glass_access (company_id);
create index if not exists invites_invited_by_idx on public.invites (invited_by);
create index if not exists invites_invited_user_id_idx on public.invites (invited_user_id);
create index if not exists invites_lead_id_idx on public.invites (lead_id);
create index if not exists leads_converted_company_id_idx on public.leads (converted_company_id);

-- ---------------------------------------------------------------------------------------------
-- One permissive policy per table, role and action. The rules are unchanged: each merged policy
-- is the OR of the two or three it replaces.
-- ---------------------------------------------------------------------------------------------

-- companies
drop policy companies_select_member on public.companies;
drop policy companies_select_staff on public.companies;
create policy companies_select on public.companies
  for select to authenticated
  using (private.is_member(id) or private.is_staff());

drop policy companies_update_admin on public.companies;
drop policy companies_update_staff on public.companies;
create policy companies_update on public.companies
  for update to authenticated
  using (private.has_role(id, 'admin') or private.is_staff('admin') or private.is_staff('sales'))
  with check (private.has_role(id, 'admin') or private.is_staff('admin') or private.is_staff('sales'));

-- profiles
drop policy profiles_select_self on public.profiles;
drop policy profiles_select_teammates on public.profiles;
drop policy profiles_select_staff on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.shares_company_with(id) or private.is_staff());

-- memberships
drop policy memberships_select_member on public.memberships;
drop policy memberships_select_staff on public.memberships;
create policy memberships_select on public.memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_member(company_id) or private.is_staff());

drop policy memberships_update_admin on public.memberships;
drop policy memberships_update_staff_admin on public.memberships;
create policy memberships_update on public.memberships
  for update to authenticated
  using ((private.has_role(company_id, 'admin') and role in ('member', 'viewer')) or private.is_staff('admin'))
  with check ((private.has_role(company_id, 'admin') and role in ('member', 'viewer')) or private.is_staff('admin'));

drop policy memberships_delete_admin on public.memberships;
drop policy memberships_delete_staff_admin on public.memberships;
create policy memberships_delete on public.memberships
  for delete to authenticated
  using ((private.has_role(company_id, 'admin') and role in ('member', 'viewer')) or private.is_staff('admin'));

-- staff
drop policy staff_select_self on public.staff;
drop policy staff_select_admin on public.staff;
create policy staff_select on public.staff
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_staff('admin'));

-- invites
drop policy invites_select_staff on public.invites;
drop policy invites_select_admin on public.invites;
create policy invites_select on public.invites
  for select to authenticated
  using (private.is_staff() or private.has_role(company_id, 'admin'));

drop policy invites_insert_staff on public.invites;
drop policy invites_insert_admin on public.invites;
create policy invites_insert on public.invites
  for insert to authenticated
  with check (
    private.is_staff('admin')
    or private.is_staff('sales')
    or (
      private.has_role(company_id, 'admin')
      and role in ('member', 'viewer')
      and status = 'pending'
      and invited_by = (select auth.uid())
    )
  );

drop policy invites_update_staff on public.invites;
drop policy invites_update_admin on public.invites;
create policy invites_update on public.invites
  for update to authenticated
  using (
    private.is_staff('admin')
    or private.is_staff('sales')
    or (private.has_role(company_id, 'admin') and role in ('member', 'viewer'))
  )
  with check (
    private.is_staff('admin')
    or private.is_staff('sales')
    or (private.has_role(company_id, 'admin') and role in ('member', 'viewer'))
  );

-- audit_log
drop policy audit_log_select_staff_admin on public.audit_log;
drop policy audit_log_select_company_admin on public.audit_log;
create policy audit_log_select on public.audit_log
  for select to authenticated
  using (private.is_staff('admin') or (company_id is not null and private.has_role(company_id, 'admin')));

-- break_glass_access
drop policy break_glass_select_own on public.break_glass_access;
drop policy break_glass_select_staff_admin on public.break_glass_access;
create policy break_glass_select on public.break_glass_access
  for select to authenticated
  using (staff_user_id = (select auth.uid()) or private.is_staff('admin'));
