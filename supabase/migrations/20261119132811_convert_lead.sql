-- S3.4.3 · "Convert to client": one step from a lead to a company with an invite for its founder.
--
-- Error codes the server maps to plain messages:
--   SQ001  the lead was already converted
--   SQ002  the lead's email already has a StratiqAI login in a company or on the team (ADR-0060:
--          a login belongs to one company in V1), so an invite could never be accepted
--
-- Callable by the service role only. The server checks the caller's staff role from their session,
-- then calls this with that staff member's id; the function checks the role again. Everything
-- happens in one transaction: either the company, the invite and the lead's new status all exist,
-- or none of them do. The server then sends the invite email.

create function public.convert_lead_to_client(
  p_staff_user_id uuid,
  p_lead_id uuid,
  p_plan text
)
returns table (company_id uuid, invite_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.leads%rowtype;
  v_company_id uuid;
  v_invite_id uuid;
begin
  if not exists (
    select 1 from public.staff s
    where s.user_id = p_staff_user_id and s.active and s.role in ('admin', 'sales')
  ) then
    raise exception 'only StratiqAI admin or sales staff can convert a lead'
      using errcode = '42501';
  end if;
  if p_plan is null or p_plan not in ('design-partner', 'early-bird', 'standard') then
    raise exception 'choose a plan: design-partner, early-bird or standard'
      using errcode = '22023';
  end if;

  select * into v_lead from public.leads l where l.id = p_lead_id for update;
  if not found then
    raise exception 'lead not found' using errcode = 'P0002';
  end if;
  if v_lead.converted_company_id is not null then
    raise exception 'this lead has already been converted' using errcode = 'SQ001';
  end if;
  if exists (
    select 1 from public.profiles p
    where lower(p.email) = lower(v_lead.work_email)
      and (
        exists (select 1 from public.memberships m where m.user_id = p.id)
        or exists (select 1 from public.staff s where s.user_id = p.id)
      )
  ) then
    raise exception 'this email already has a StratiqAI login with a company or on the team'
      using errcode = 'SQ002';
  end if;

  insert into public.companies (name, stage, plan_code, status)
  values (v_lead.company, v_lead.stage, p_plan, 'invited')
  returning id into v_company_id;

  insert into public.invites (email, company_id, role, invited_by, lead_id)
  values (lower(v_lead.work_email), v_company_id, 'owner', p_staff_user_id, v_lead.id)
  returning id into v_invite_id;

  update public.leads
    set status = 'closed-won', converted_company_id = v_company_id, converted_at = now()
    where id = v_lead.id;

  perform private.write_audit(
    'leads.converted',
    'leads',
    v_lead.id::text,
    v_company_id,
    jsonb_build_object('plan_code', p_plan, 'invite_id', v_invite_id),
    p_staff_user_id
  );

  company_id := v_company_id;
  invite_id := v_invite_id;
  return next;
end;
$$;

revoke all on function public.convert_lead_to_client(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.convert_lead_to_client(uuid, uuid, text) to service_role;

-- Stabilization ST3 review: staff may change a lead's status and notes, and nothing else. Before
-- this, the UPDATE grant covered every column, so a caller could clear `converted_company_id`
-- and convert the same lead twice. Only `convert_lead_to_client` writes the `converted_*` fields.
revoke update on public.leads from authenticated;
grant update (status, notes) on public.leads to authenticated;
