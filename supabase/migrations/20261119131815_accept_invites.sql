-- S3.2.2 · Accepting an invite.
--
-- After the invitee has set their password, the server calls `public.accept_invites_for(user_id)`
-- with its own key, for the login it has just verified. It turns every open invite for that login's
-- email into a membership. This is the only way a membership is created for a client: nothing in
-- the browser can insert one, and the function is not callable by a signed-in person.

-- Private functions that change team-controlled company fields say so with a transaction-local
-- setting. The API can't set it: only SQL inside the database can.
create or replace function private.guard_company_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
    or coalesce(current_setting('stratiq.trusted_write', true), '') = 'on'
    or private.is_staff()
  then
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

create function public.accept_invites_for(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_count integer := 0;
  v_invite record;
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

    v_count := v_count + 1;
  end loop;
  perform set_config('stratiq.trusted_write', 'off', true);

  return v_count;
end;
$$;

revoke all on function public.accept_invites_for(uuid) from public, anon, authenticated;
grant execute on function public.accept_invites_for(uuid) to service_role;
