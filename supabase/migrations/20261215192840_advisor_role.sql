-- Security sprint SEC2.D (15 Dec 2026) · The advisor role: a fractional CFO working for a client (ADR-0107).
--
-- An advisor ranks with an admin (decision D8, the recommended option: "like an admin, but can't remove the
-- owner or change billing"). The existing policies already give exactly that:
--   * like an admin: invite and manage members and viewers, edit the company's details, read its audit log,
--     connect QuickBooks and Stripe, and everything a member can do;
--   * never: change or remove an owner or admin (admins can only touch members and viewers), or change the
--     company's plan, status or test flag (only StratiqAI staff, `private.guard_company_columns`).
-- Billing isn't built; when it is, its rules stay owner-only.

alter table public.memberships drop constraint if exists memberships_role_check;
alter table public.memberships
  add constraint memberships_role_check check (role in ('owner', 'advisor', 'admin', 'member', 'viewer'));

alter table public.invites drop constraint if exists invites_role_check;
alter table public.invites
  add constraint invites_role_check check (role in ('owner', 'advisor', 'admin', 'member', 'viewer'));

create or replace function private.role_rank(p_role text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_role
    when 'owner' then 4
    when 'advisor' then 3
    when 'admin' then 3
    when 'member' then 2
    when 'viewer' then 1
    else 0
  end;
$$;
