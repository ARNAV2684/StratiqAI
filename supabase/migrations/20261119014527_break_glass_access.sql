-- S3.4.6 · Break-glass access: staff never see a client's numbers by default.
--
-- Tables that hold a client's numbers (billing invoices now; the ledger, Stripe data and engine
-- runs later) use `private.can_read_company_data(company_id)` in their SELECT policy. It is true
-- for the company's own members, and for a staff member only while they hold an open, unexpired
-- break-glass access for that company. Opening one needs a written reason, lasts at most four
-- hours, and is written to the audit log.

create table public.break_glass_access (
  id uuid primary key default gen_random_uuid(),
  staff_user_id uuid not null references public.profiles (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 10 and 500),
  opened_at timestamptz not null default now(),
  expires_at timestamptz not null,
  closed_at timestamptz,
  check (expires_at > opened_at and expires_at <= opened_at + interval '4 hours')
);

comment on table public.break_glass_access is
  'Time-limited, reasoned staff access to one company''s numbers. Rows are written only by open_break_glass().';

create index break_glass_access_lookup_idx
  on public.break_glass_access (staff_user_id, company_id, expires_at desc);

revoke all on public.break_glass_access from anon, authenticated;
grant select on public.break_glass_access to authenticated;
grant all on public.break_glass_access to service_role;

create policy break_glass_select_own on public.break_glass_access
  for select to authenticated
  using (staff_user_id = (select auth.uid()));

create policy break_glass_select_staff_admin on public.break_glass_access
  for select to authenticated
  using (private.is_staff('admin'));

create or replace function private.has_break_glass(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_staff()
    and exists (
      select 1
      from public.break_glass_access b
      where b.company_id = p_company_id
        and b.staff_user_id = (select auth.uid())
        and b.closed_at is null
        and b.expires_at > now()
    );
$$;

-- The one check every table of client numbers uses for reading.
create or replace function private.can_read_company_data(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_member(p_company_id) or private.has_break_glass(p_company_id);
$$;

revoke all on function private.has_break_glass(uuid) from public;
revoke all on function private.can_read_company_data(uuid) from public;
grant execute on function private.has_break_glass(uuid) to authenticated, service_role;
grant execute on function private.can_read_company_data(uuid) to authenticated, service_role;

-- Open an access. Staff admins and support only; sales never need a client's numbers.
create or replace function public.open_break_glass(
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
  if not (private.is_staff('admin') or private.is_staff('support')) then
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
  values ((select auth.uid()), p_company_id, btrim(p_reason), now() + make_interval(mins => v_minutes))
  returning id into v_id;

  perform private.write_audit(
    'break_glass.opened',
    'break_glass_access',
    v_id::text,
    p_company_id,
    jsonb_build_object('reason', btrim(p_reason), 'minutes', v_minutes)
  );
  return v_id;
end;
$$;

-- Close it early. The person who opened it, or a staff admin.
create or replace function public.close_break_glass(p_id uuid)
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
  if not (private.is_staff() and (v_row.staff_user_id = (select auth.uid()) or private.is_staff('admin'))) then
    raise exception 'not allowed to close this access' using errcode = '42501';
  end if;
  if v_row.closed_at is not null then
    return false;
  end if;
  update public.break_glass_access set closed_at = now() where id = p_id;
  perform private.write_audit('break_glass.closed', 'break_glass_access', p_id::text, v_row.company_id, '{}'::jsonb);
  return true;
end;
$$;

revoke all on function public.open_break_glass(uuid, text, integer) from public, anon;
revoke all on function public.close_break_glass(uuid) from public, anon;
grant execute on function public.open_break_glass(uuid, text, integer) to authenticated;
grant execute on function public.close_break_glass(uuid) to authenticated;
