-- S3.1.6 · Access helpers and the RLS policies for the accounts tables.
--
-- The helpers live in `private` (not exposed through the API), run as their owner so they can
-- read memberships and staff without recursion, and pin an empty search_path.
--
--   private.is_member(company_id)        the caller belongs to the company, in any role
--   private.has_role(company_id, role)   the caller's role is `role` or higher
--                                        (owner > admin > member > viewer)
--   private.is_staff(role)               the caller is active StratiqAI staff; with a role,
--                                        exactly that role; with no role, any role
--
-- Staff policies cover leads, invites and the companies table (no financial numbers). Staff get
-- no policy on any table that holds a client's numbers: see docs/security/roles.md.

create or replace function private.is_member(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.company_id = p_company_id
      and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.role_rank(p_role text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_role
    when 'owner' then 4
    when 'admin' then 3
    when 'member' then 2
    when 'viewer' then 1
    else 0
  end;
$$;

create or replace function private.has_role(p_company_id uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.role_rank(p_role) > 0
    and exists (
      select 1
      from public.memberships m
      where m.company_id = p_company_id
        and m.user_id = (select auth.uid())
        and private.role_rank(m.role) >= private.role_rank(p_role)
    );
$$;

create or replace function private.is_staff(p_role text default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff s
    where s.user_id = (select auth.uid())
      and s.active
      and (p_role is null or s.role = p_role)
  );
$$;

-- The caller and the given person belong to at least one company together.
create or replace function private.shares_company_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships mine
    join public.memberships theirs on theirs.company_id = mine.company_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = p_user_id
  );
$$;

revoke all on function private.is_member(uuid) from public;
revoke all on function private.role_rank(text) from public;
revoke all on function private.has_role(uuid, text) from public;
revoke all on function private.is_staff(text) from public;
revoke all on function private.shares_company_with(uuid) from public;
-- Policies run as the caller, so the caller needs EXECUTE. The schema itself stays closed:
-- the API can't reach `private`, and nobody can call these by name without USAGE on it.
grant execute on function private.is_member(uuid) to authenticated, service_role;
grant execute on function private.role_rank(text) to authenticated, service_role;
grant execute on function private.has_role(uuid, text) to authenticated, service_role;
grant execute on function private.is_staff(text) to authenticated, service_role;
grant execute on function private.shares_company_with(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- companies
-- ---------------------------------------------------------------------------------------------
create policy companies_select_member on public.companies
  for select to authenticated
  using (private.is_member(id));

create policy companies_select_staff on public.companies
  for select to authenticated
  using (private.is_staff());

create policy companies_update_admin on public.companies
  for update to authenticated
  using (private.has_role(id, 'admin'))
  with check (private.has_role(id, 'admin'));

create policy companies_insert_staff on public.companies
  for insert to authenticated
  with check (private.is_staff('admin') or private.is_staff('sales'));

create policy companies_update_staff on public.companies
  for update to authenticated
  using (private.is_staff('admin') or private.is_staff('sales'))
  with check (private.is_staff('admin') or private.is_staff('sales'));

-- Owners and admins edit their company's details, never the fields the team controls.
create or replace function private.guard_company_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- No signed-in person (the server's own key, a migration, a job): nothing to guard.
  if (select auth.uid()) is null or private.is_staff() then
    return new;
  end if;
  if new.plan_code is distinct from old.plan_code
    or new.is_test is distinct from old.is_test
    or new.status is distinct from old.status
    or new.onboarding_completed_at is distinct from old.onboarding_completed_at
    or new.currency is distinct from old.currency
    or new.deleted_at is distinct from old.deleted_at
    or new.created_at is distinct from old.created_at
  then
    raise exception 'only the StratiqAI team can change the plan, status or test flag of a company'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger companies_guard_columns
  before update on public.companies
  for each row execute function private.guard_company_columns();

-- ---------------------------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------------------------
create policy profiles_select_self on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_select_teammates on public.profiles
  for select to authenticated
  using (private.shares_company_with(id));

create policy profiles_select_staff on public.profiles
  for select to authenticated
  using (private.is_staff());

create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- memberships
--   Rows are created by private functions when an invite is accepted, never by a client insert.
-- ---------------------------------------------------------------------------------------------
create policy memberships_select_member on public.memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_member(company_id));

create policy memberships_select_staff on public.memberships
  for select to authenticated
  using (private.is_staff());

-- Owners and admins manage members and viewers. Nobody promotes to owner or admin from the app.
create policy memberships_update_admin on public.memberships
  for update to authenticated
  using (private.has_role(company_id, 'admin') and role in ('member', 'viewer'))
  with check (private.has_role(company_id, 'admin') and role in ('member', 'viewer'));

create policy memberships_delete_admin on public.memberships
  for delete to authenticated
  using (private.has_role(company_id, 'admin') and role in ('member', 'viewer'));

create policy memberships_insert_staff_admin on public.memberships
  for insert to authenticated
  with check (private.is_staff('admin'));

create policy memberships_update_staff_admin on public.memberships
  for update to authenticated
  using (private.is_staff('admin'))
  with check (private.is_staff('admin'));

create policy memberships_delete_staff_admin on public.memberships
  for delete to authenticated
  using (private.is_staff('admin'));

-- ---------------------------------------------------------------------------------------------
-- staff
-- ---------------------------------------------------------------------------------------------
create policy staff_select_self on public.staff
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy staff_select_admin on public.staff
  for select to authenticated
  using (private.is_staff('admin'));

create policy staff_insert_admin on public.staff
  for insert to authenticated
  with check (private.is_staff('admin'));

create policy staff_update_admin on public.staff
  for update to authenticated
  using (private.is_staff('admin'))
  with check (private.is_staff('admin'));

create policy staff_delete_admin on public.staff
  for delete to authenticated
  using (private.is_staff('admin'));

-- ---------------------------------------------------------------------------------------------
-- leads: staff only. Support reads; admin and sales also update. Inserts come from the server.
-- ---------------------------------------------------------------------------------------------
create policy leads_select_staff on public.leads
  for select to authenticated
  using (private.is_staff());

create policy leads_update_staff on public.leads
  for update to authenticated
  using (private.is_staff('admin') or private.is_staff('sales'))
  with check (private.is_staff('admin') or private.is_staff('sales'));

-- ---------------------------------------------------------------------------------------------
-- invites
-- ---------------------------------------------------------------------------------------------
create policy invites_select_staff on public.invites
  for select to authenticated
  using (private.is_staff());

create policy invites_insert_staff on public.invites
  for insert to authenticated
  with check (private.is_staff('admin') or private.is_staff('sales'));

create policy invites_update_staff on public.invites
  for update to authenticated
  using (private.is_staff('admin') or private.is_staff('sales'))
  with check (private.is_staff('admin') or private.is_staff('sales'));

create policy invites_select_admin on public.invites
  for select to authenticated
  using (private.has_role(company_id, 'admin'));

-- Owners and admins invite members and viewers to their own company, in their own name.
create policy invites_insert_admin on public.invites
  for insert to authenticated
  with check (
    private.has_role(company_id, 'admin')
    and role in ('member', 'viewer')
    and status = 'pending'
    and invited_by = (select auth.uid())
  );

create policy invites_update_admin on public.invites
  for update to authenticated
  using (private.has_role(company_id, 'admin') and role in ('member', 'viewer'))
  with check (private.has_role(company_id, 'admin') and role in ('member', 'viewer'));
