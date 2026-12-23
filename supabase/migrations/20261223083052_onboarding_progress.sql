-- S4.1.1 · Where each company is on the way in: one row per company, one status per step.
--
-- The steps (S4.1.2, apps/app/src/lib/onboarding/steps.ts): set password (S3) → welcome → company
-- details → QuickBooks → Stripe → reading your books → first look. The plan and card step arrives with
-- billing (S4.3, parked), with its own columns. Onboarding is complete when the first look is done; the
-- server then sets companies.onboarding_completed_at, which the route guards already read (S3.2.5).
--
-- Members read their own company's row; staff read every row (the admin console's progress, S4.1.3),
-- so nothing financial may ever be stored here. The first load's counters stay in sync_runs.
-- Nobody writes from the browser: the server writes with its own key after checking the person's role.

create table public.onboarding_progress (
  company_id uuid primary key references public.companies (id) on delete cascade,
  welcome_seen_at timestamptz,
  details_saved_at timestamptz,
  -- How connecting went during onboarding. Whether it is connected today is public.connections' job.
  quickbooks_status text not null default 'pending'
    check (quickbooks_status in ('pending', 'connected', 'failed', 'cancelled')),
  quickbooks_at timestamptz,
  stripe_status text not null default 'pending'
    check (stripe_status in ('pending', 'connected', 'failed', 'cancelled', 'skipped')),
  stripe_at timestamptz,
  -- The first 24-month load.
  first_sync_status text not null default 'pending'
    check (first_sync_status in ('pending', 'running', 'done', 'failed')),
  first_sync_started_at timestamptz,
  first_sync_finished_at timestamptz,
  first_look_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (first_sync_finished_at is null or first_sync_started_at is not null)
);

comment on table public.onboarding_progress is
  'Onboarding steps per company (S4.1.1). Written by the server only. No financial numbers: staff read it.';

create trigger onboarding_progress_set_updated_at
  before update on public.onboarding_progress
  for each row execute function private.set_updated_at();

create trigger onboarding_progress_audit after insert or update or delete on public.onboarding_progress
  for each row execute function private.audit_row_change();

-- ----- Who reads, who writes --------------------------------------------------------------------------

alter table public.onboarding_progress enable row level security;

revoke all on public.onboarding_progress from anon, authenticated, service_role;
grant select on public.onboarding_progress to authenticated;
-- The row is made by the trigger below and leaves with its company: the server only updates it.
grant select, update on public.onboarding_progress to service_role;

create policy onboarding_progress_select on public.onboarding_progress
  for select to authenticated
  using (private.is_member(company_id) or private.is_staff());

-- ----- Every company has a row, from the moment it exists ---------------------------------------------

-- `security definer` because staff create companies (convert a lead) and may not write this table.
create function private.create_onboarding_progress()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.onboarding_progress (company_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

revoke all on function private.create_onboarding_progress() from public;

create trigger companies_create_onboarding_progress after insert on public.companies
  for each row execute function private.create_onboarding_progress();

-- Companies that exist already get theirs too. One that finished onboarding before this table existed
-- is marked done at the time it finished; Stripe says "skipped" where it was never connected.
insert into public.onboarding_progress (
  company_id, welcome_seen_at, details_saved_at, quickbooks_status, quickbooks_at, stripe_status, stripe_at,
  first_sync_status, first_sync_started_at, first_sync_finished_at, first_look_at
)
select
  c.id, c.onboarding_completed_at, c.onboarding_completed_at,
  case when c.onboarding_completed_at is null then 'pending' else 'connected' end, c.onboarding_completed_at,
  case
    when c.onboarding_completed_at is null then 'pending'
    when exists (
      select 1 from public.connections s
      where s.company_id = c.id and s.source = 'stripe' and s.connected_at is not null
    ) then 'connected'
    else 'skipped'
  end, c.onboarding_completed_at,
  case when c.onboarding_completed_at is null then 'pending' else 'done' end,
  c.onboarding_completed_at, c.onboarding_completed_at, c.onboarding_completed_at
from public.companies c
on conflict do nothing;
