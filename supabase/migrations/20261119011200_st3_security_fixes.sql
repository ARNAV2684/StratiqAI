-- Stabilization ST3.A (19 Nov 2026) · Security fixes found in the audit of the overnight build.
-- Makes the database match ADR-0060, which Arnav accepted on 19 Nov 2026.
--
-- 1. Memberships: a company admin may change only a teammate's role. Before this, the UPDATE
--    grant covered every column, so an admin could rewrite `user_id` and put any login into
--    their company without an invite. Memberships are created only by `accept_invites_for`
--    (ADR-0060 point 5), so nobody signed in may insert one.
-- 2. Invites: who sent an invite, and when it ends, are set by the database. A signed-in admin
--    may create an invite (email, company, role) and cancel it, nothing else.
-- 3. One company per login (ADR-0060 point 8, Arnav's answer of 19 Nov): accepting invites joins
--    a login to one company only. Open invites from other companies are cancelled, and each
--    cancellation is written to the audit log.
-- 4. Audit log: the `x-sq-ip` and `x-sq-user-agent` headers are trusted only from the server's own
--    key. A signed-in caller of the API could set them to anything, so from a signed-in caller
--    they are kept in `details` as `reported_ip` / `reported_user_agent`, and the `ip` column
--    holds the address the database's gateway saw.

-- ---------------------------------------------------------------------------------------------
-- 1. Memberships
-- ---------------------------------------------------------------------------------------------
revoke insert, update on public.memberships from authenticated;
grant update (role) on public.memberships to authenticated;
drop policy if exists memberships_insert_staff_admin on public.memberships;

-- ---------------------------------------------------------------------------------------------
-- 2. Invites
-- ---------------------------------------------------------------------------------------------
alter table public.invites alter column invited_by set default auth.uid();

revoke insert, update on public.invites from authenticated;
grant insert (email, company_id, role) on public.invites to authenticated;
grant update (status, cancelled_at) on public.invites to authenticated;

-- A signed-in person may only cancel an open invite. Re-opening, re-sending and extending happen
-- on the server, with its own key.
drop policy invites_update on public.invites;
create policy invites_update on public.invites
  for update to authenticated
  using (
    status = 'pending'
    and (
      private.is_staff('admin')
      or private.is_staff('sales')
      or (private.has_role(company_id, 'admin') and role in ('member', 'viewer'))
    )
  )
  with check (
    status = 'cancelled'
    and (
      private.is_staff('admin')
      or private.is_staff('sales')
      or (private.has_role(company_id, 'admin') and role in ('member', 'viewer'))
    )
  );

-- ---------------------------------------------------------------------------------------------
-- 3. One company per login
-- ---------------------------------------------------------------------------------------------
create or replace function public.accept_invites_for(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_company uuid;
  v_invite record;
  v_accepted integer := 0;
begin
  -- The email comes from the login itself, never from anything a caller sends.
  select lower(u.email) into v_email from auth.users u where u.id = p_user_id;
  if v_email is null then
    return 0;
  end if;

  update public.invites
    set status = 'expired'
    where email = v_email and status = 'pending' and expires_at <= now();

  -- The company this login already belongs to, if any.
  select m.company_id into v_company
    from public.memberships m
    where m.user_id = p_user_id
    order by m.created_at
    limit 1;

  perform set_config('stratiq.trusted_write', 'on', true);

  if v_company is null then
    -- Not in a company yet: accept the oldest open invite.
    select i.id, i.company_id, i.role into v_invite
      from public.invites i
      where i.email = v_email and i.status = 'pending' and i.expires_at > now()
      order by i.created_at
      limit 1
      for update;
    if found then
      insert into public.memberships (user_id, company_id, role)
      values (p_user_id, v_invite.company_id, v_invite.role)
      on conflict (user_id, company_id) do nothing;

      update public.invites
        set status = 'accepted', accepted_at = now(), invited_user_id = p_user_id
        where id = v_invite.id;

      -- The first person in moves the company from "invited" to "onboarding".
      update public.companies
        set status = 'onboarding'
        where id = v_invite.company_id and status = 'invited';

      v_company := v_invite.company_id;
      v_accepted := 1;
    end if;
  end if;

  -- Any other open invite for this login is for a second company: cancel it and say why.
  if v_company is not null then
    for v_invite in
      select i.id, i.company_id
      from public.invites i
      where i.email = v_email and i.status = 'pending' and i.company_id <> v_company
      for update
    loop
      update public.invites
        set status = 'cancelled', cancelled_at = now(), invited_user_id = p_user_id
        where id = v_invite.id;
      perform private.write_audit(
        'invites.cancelled_second_company',
        'invites',
        v_invite.id::text,
        v_invite.company_id,
        jsonb_build_object('reason', 'a login belongs to one company in V1 (ADR-0060)'),
        p_user_id
      );
    end loop;
  end if;

  perform set_config('stratiq.trusted_write', 'off', true);

  return v_accepted;
end;
$$;

revoke all on function public.accept_invites_for(uuid) from public, anon, authenticated;
grant execute on function public.accept_invites_for(uuid) to service_role;

-- ---------------------------------------------------------------------------------------------
-- 4. Audit log: request details are trusted only from the server's own key
-- ---------------------------------------------------------------------------------------------
create or replace function private.write_audit(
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
  v_trusted boolean := v_uid is null and v_role = 'service_role';
  v_details jsonb := coalesce(p_details, '{}'::jsonb);
  v_id bigint;
begin
  -- From a signed-in caller, what the x-sq-* headers claim is kept, but only as "reported", so a
  -- reader can tell it apart from the address the database itself saw.
  if not v_trusted then
    if private.request_header('x-sq-ip') is not null then
      v_details := v_details || jsonb_build_object('reported_ip', left(private.request_header('x-sq-ip'), 64));
    end if;
    if private.request_header('x-sq-user-agent') is not null then
      v_details := v_details
        || jsonb_build_object('reported_user_agent', left(private.request_header('x-sq-user-agent'), 300));
    end if;
  end if;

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
    v_details,
    -- The server's own key may pass on the visitor's address; for anyone else this is the
    -- address the database's gateway saw.
    left(coalesce(
      case when v_trusted then private.request_header('x-sq-ip') end,
      nullif(btrim(split_part(coalesce(private.request_header('x-forwarded-for'), ''), ',', 1)), '')
    ), 64),
    left(coalesce(
      case when v_trusted then private.request_header('x-sq-user-agent') end,
      private.request_header('user-agent')
    ), 300)
  )
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function private.write_audit(text, text, text, uuid, jsonb, uuid) from public;
grant execute on function private.write_audit(text, text, text, uuid, jsonb, uuid) to service_role;
