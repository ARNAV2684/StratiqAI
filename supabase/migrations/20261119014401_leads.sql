-- S3.1.4 · Leads: what the website's early-access form sends (the contract in docs/api/leads.md).
-- Rows are written by the server (`POST /api/leads`) and read only by staff.

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  work_email text not null check (char_length(work_email) between 3 and 320),
  company text not null check (char_length(company) between 1 and 160),
  stage text not null check (stage in ('pre-seed', 'seed', 'series-a', 'series-b-plus', 'other')),
  -- "How did you hear about us?" The plan calls this the source.
  heard_from text check (heard_from is null or char_length(heard_from) <= 200),
  challenge text check (challenge is null or char_length(challenge) <= 2000),
  loi_interest boolean not null default false,
  plan_interest text check (plan_interest is null or plan_interest in ('design-partner', 'early-bird', 'standard')),
  status text not null default 'new' check (status in ('new', 'contacted', 'closed-won', 'lost')),
  notes text not null default '' check (char_length(notes) <= 10000),
  -- Set by "Convert to client".
  converted_company_id uuid references public.companies (id) on delete set null,
  converted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.leads is 'Early-access form submissions. Staff only.';

create index leads_status_created_idx on public.leads (status, created_at desc);
create index leads_work_email_idx on public.leads (lower(work_email));

create trigger leads_set_updated_at
  before update on public.leads
  for each row execute function private.set_updated_at();

revoke all on public.leads from anon, authenticated;
grant select, update on public.leads to authenticated;
grant all on public.leads to service_role;
