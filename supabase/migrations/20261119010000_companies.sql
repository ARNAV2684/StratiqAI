-- S3.1.1 · Companies: one row per client company.
--
-- Nothing here is a financial number. Staff may read and edit these fields (policies arrive in
-- 20261119010500_access_helpers_and_policies.sql); a client's numbers live in other tables that
-- staff can't read by default.

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160),
  legal_name text check (legal_name is null or char_length(legal_name) <= 200),
  website text check (website is null or char_length(website) <= 300),
  stage text check (stage is null or stage in ('pre-seed', 'seed', 'series-a', 'series-b-plus', 'other')),
  team_size integer check (team_size is null or team_size between 1 and 100000),
  -- The month the fiscal year starts in: 1 = January … 12 = December.
  fiscal_year_start_month smallint not null default 1 check (fiscal_year_start_month between 1 and 12),
  -- USD only in V1 (L13). Kept as a column so the rule is visible in the data.
  currency text not null default 'USD' check (currency = 'USD'),
  -- IANA name, used for the morning email.
  timezone text not null default 'America/Los_Angeles' check (char_length(timezone) between 1 and 64),
  -- The plan the team picked when the deal closed (ADR-0030). Billing state lives in billing_* tables.
  plan_code text check (plan_code is null or plan_code in ('design-partner', 'early-bird', 'standard')),
  -- A practice or demo company: never billed, never counted.
  is_test boolean not null default false,
  status text not null default 'invited' check (status in ('invited', 'onboarding', 'active', 'paused', 'closed')),
  -- Set when onboarding finishes. Route guards send people to onboarding until it is set.
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.companies is 'Client companies. No financial numbers live here.';

create trigger companies_set_updated_at
  before update on public.companies
  for each row execute function private.set_updated_at();

revoke all on public.companies from anon, authenticated;
grant select, insert, update on public.companies to authenticated;
grant all on public.companies to service_role;
