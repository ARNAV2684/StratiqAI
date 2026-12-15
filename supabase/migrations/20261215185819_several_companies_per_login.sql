-- Security sprint SEC2.A (15 Dec 2026) · A login may belong to several companies (ADR-0106).
--
-- ADR-0060 point 8 (one company per login, 19 Nov 2026) is lifted so a fractional CFO can work for
-- several clients from one login. Each company stays its own tenant: row-level security already
-- checks membership per company (`private.is_member`, `private.has_role`), so nothing else in the
-- database changes. Only the invite step did enforce one company.
--
-- Accepting invites now joins every company that invited this login, once per company, and no
-- longer cancels the others. A company's invite is that company's approval: it is created only by
-- the company's owner or admin (or by StratiqAI staff converting a lead), never by the invitee.

create or replace function public.accept_invites_for(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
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

  perform set_config('stratiq.trusted_write', 'on', true);

  -- Every open invite, oldest first. A second open invite to a company this login has already
  -- joined adds nothing: the membership it would create exists, so its role is not changed.
  for v_invite in
    select i.id, i.company_id, i.role
    from public.invites i
    where i.email = v_email and i.status = 'pending' and i.expires_at > now()
    order by i.created_at
    for update
  loop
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

    v_accepted := v_accepted + 1;
  end loop;

  perform set_config('stratiq.trusted_write', 'off', true);

  return v_accepted;
end;
$$;

revoke all on function public.accept_invites_for(uuid) from public, anon, authenticated;
grant execute on function public.accept_invites_for(uuid) to service_role;
