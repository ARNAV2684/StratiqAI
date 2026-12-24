-- Two-step sign-in for every role (ADR-0115, amends ADR-0109).
--
-- Who must have a phone set up, once the switch is on: active StratiqAI staff, as before, and now everyone who
-- belongs to a company, whatever their role. Members and viewers read the same numbers as an owner does. No role
-- is named here, so a role added later is covered too.
--
-- Function body only. The switch (`private.security_settings.two_step_required`) is not touched: it stays as it
-- is, and it starts off in a new database. How to turn it on and off: docs/runbooks/production.md.
create or replace function private.must_use_two_step()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select s.two_step_required from private.security_settings s)
    and (
      private.is_staff()
      or exists (select 1 from public.memberships m where m.user_id = (select auth.uid()))
    );
$$;
