-- S4.1.1 · Where each company is on the way in: one row per company, one status per step.
--
-- The steps (S4.1.2, apps/app/src/lib/onboarding/steps.ts): set password (S3) → welcome → company
-- details → plan and card → QuickBooks → Stripe → reading your books → first look. Onboarding is
-- complete when the first look is done; the server then sets companies.onboarding_completed_at,
-- which the route guards already read (S3.2.5).
--
-- Members read their own company's row; staff read every row (the admin console's progress,
-- S4.1.3). Nobody writes from the browser: the server writes with its own key after checking
-- the person's role, so a step can't be marked done by hand.

create table public.onboarding_progress (
  company_id uuid primary key references public.companies (id) on delete cascade,
  welcome_seen_at timestamptz,
  details_saved_at timestamptz,
  -- StratiqAI's own plan and card. Skipped until billing (S4.3) is built.
  plan_status text not null default 'pending' check (plan_status in ('pending', 'done', 'skipped')),
  plan_at timestamptz,
  -- The client's books. Practice connections until S6 (Stripe) and S7 (QuickBooks) make them real.
  quickbooks_status text not null default 'pending'
    check (quickbooks_status in ('pending', 'connected', 'failed', 'cancelled')),
  quickbooks_at timestamptz,
  stripe_status text not null default 'pending'
    check (stripe_status in ('pending', 'connected', 'failed', 'cancelled', 'skipped')),
  stripe_at timestamptz,
  -- The first 24-month load, and its counters for "Reading your books" (S4.6.1).
  first_sync_status text not null default 'pending'
    check (first_sync_status in ('pending', 'running', 'done', 'failed')),
  first_sync_started_at timestamptz,
  first_sync_finished_at timestamptz,
  reading jsonb not null default '{}'::jsonb check (jsonb_typeof(reading) = 'object'),
  first_look_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (first_sync_finished_at is null or first_sync_started_at is not null)
);

comment on table public.onboarding_progress is
  'Onboarding steps per company (S4.1.1). Written by the server only. No financial numbers.';

create trigger onboarding_progress_set_updated_at
  before update on public.onboarding_progress
  for each row execute function private.set_updated_at();

create trigger onboarding_progress_audit after insert or update or delete on public.onboarding_progress
  for each row execute function private.audit_row_change();

alter table public.onboarding_progress enable row level security;

revoke all on public.onboarding_progress from anon, authenticated;
grant select on public.onboarding_progress to authenticated;
grant all on public.onboarding_progress to service_role;

create policy onboarding_progress_select on public.onboarding_progress
  for select to authenticated
  using (private.is_member(company_id) or private.is_staff());

-- Every company gets its row the moment it exists, so the steps always have somewhere to live.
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

-- Companies that exist already get theirs too. Those that finished onboarding before this table
-- existed (the practice company) are marked done step by step, at the time they finished.
insert into public.onboarding_progress (company_id)
select id from public.companies
on conflict do nothing;

update public.onboarding_progress p
set welcome_seen_at = c.onboarding_completed_at,
    details_saved_at = c.onboarding_completed_at,
    plan_status = 'skipped',
    plan_at = c.onboarding_completed_at,
    quickbooks_status = 'connected',
    quickbooks_at = c.onboarding_completed_at,
    stripe_status = 'connected',
    stripe_at = c.onboarding_completed_at,
    first_sync_status = 'done',
    first_sync_started_at = c.onboarding_completed_at,
    first_sync_finished_at = c.onboarding_completed_at,
    first_look_at = c.onboarding_completed_at
from public.companies c
where c.id = p.company_id and c.onboarding_completed_at is not null;
