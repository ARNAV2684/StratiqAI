-- Security sprint SEC2.E (16 Dec 2026) · The owner approves the CFO (ADR-0107).
--
-- A company's link to its fractional CFO (an `advisor`) is the owner's to make and either side's to end:
--   * only the owner (or StratiqAI staff) may invite an advisor; the owner's invite is the approval;
--   * the CFO joins by accepting it (`accept_invites_for`, server only);
--   * the owner may cancel the invite, or remove the advisor; the advisor may leave;
--   * an admin can do none of these, and an advisor can't bring in another advisor.
-- Every step is a row change, so the audit triggers on `invites` and `memberships` log each one.

drop policy invites_insert on public.invites;
create policy invites_insert on public.invites
  for insert to authenticated
  with check (
    private.is_staff('admin')
    or private.is_staff('sales')
    or (
      status = 'pending'
      and invited_by = (select auth.uid())
      and (
        (private.has_role(company_id, 'admin') and role in ('member', 'viewer'))
        or (private.has_role(company_id, 'owner') and role = 'advisor')
      )
    )
  );

-- A signed-in person may only cancel an open invite (ST3); an advisor invite only by the owner.
drop policy invites_update on public.invites;
create policy invites_update on public.invites
  for update to authenticated
  using (
    status = 'pending'
    and (
      private.is_staff('admin')
      or private.is_staff('sales')
      or (private.has_role(company_id, 'admin') and role in ('member', 'viewer'))
      or (private.has_role(company_id, 'owner') and role = 'advisor')
    )
  )
  with check (
    status = 'cancelled'
    and (
      private.is_staff('admin')
      or private.is_staff('sales')
      or (private.has_role(company_id, 'admin') and role in ('member', 'viewer'))
      or (private.has_role(company_id, 'owner') and role = 'advisor')
    )
  );

drop policy memberships_delete on public.memberships;
create policy memberships_delete on public.memberships
  for delete to authenticated
  using (
    (private.has_role(company_id, 'admin') and role in ('member', 'viewer'))
    or (private.has_role(company_id, 'owner') and role = 'advisor')
    or (user_id = (select auth.uid()) and role = 'advisor')
    or private.is_staff('admin')
  );
