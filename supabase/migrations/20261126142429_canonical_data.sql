-- S5.2 · One shape for data: where every company's books live.
--
-- The rule for data in (Phase 3): store an exact raw copy first, then build a cleaned copy from it.
--   * connections, sync_runs  (S5.2.1): one connection per company and source; one row per sync.
--   * raw_records             (S5.2.2): append-only, an exact copy of every API object received.
--   * the cleaned rows        (S5.2.3–S5.2.5): the fields and names of docs/data/canonical-shapes.md,
--     which the engine reads and nothing else.
--   * flags                   (S5.2.6): non-USD (stored, left out of sums), Stripe test mode,
--     uncategorised accounts, opening-balance entries.
--   * row-level security      (S5.2.7): a company's members read its data (staff only with an open
--     break-glass access); nobody signed in writes it. Only the server's own key (the sync jobs and
--     the fixture loader) writes.
-- Plain-English meaning of every column: docs/data/dictionary.md (S5.2.8).
--
-- Cleaned rows are keyed by (company_id, id). `id` is built from the source's own ID
-- (`qb:account:35`, `stripe:il:il_…`), so two companies can have the same `id`. References
-- between cleaned rows (`account_id`, `customer_id`, …) hold these ids and are not foreign keys:
-- a sync may store lines before the account they point to.

-- ----- S5.2.1 · Connections and sync runs -------------------------------------------------------

create table public.connections (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  source text not null check (source in ('quickbooks', 'stripe')),
  status text not null default 'pending' check (status in ('pending', 'connected', 'error', 'disconnected')),
  scopes text[] not null default '{}',
  -- The QuickBooks company (realm) ID or the Stripe account ID.
  external_account_id text check (external_account_id is null or char_length(external_account_id) <= 200),
  -- Where the encrypted token is kept (a Vault secret's name). Never the token itself.
  token_ref text check (token_ref is null or char_length(token_ref) <= 200),
  connected_by uuid references public.profiles (id) on delete set null,
  connected_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, source)
);
comment on table public.connections is 'One per company and source (S5.2.1). Holds a reference to the token, never the token.';

create trigger connections_set_updated_at
  before update on public.connections
  for each row execute function private.set_updated_at();
create trigger connections_audit after insert or update or delete on public.connections
  for each row execute function private.audit_row_change();

create table public.sync_runs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  connection_id uuid references public.connections (id) on delete set null,
  source text not null check (source in ('quickbooks', 'stripe', 'fixture')),
  kind text not null check (kind in ('first_load', 'nightly', 'refresh', 'fixture_load')),
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Rows read and written, per object type: {"invoices": 208, ...}. No amounts.
  counts jsonb not null default '{}'::jsonb check (jsonb_typeof(counts) = 'object'),
  -- What went wrong, in words. Never a token, a payload or a customer's details.
  error text check (error is null or char_length(error) <= 2000),
  check (finished_at is null or finished_at >= started_at)
);
comment on table public.sync_runs is 'One row per sync of one source (S5.2.1): when, what kind, how many rows, and any error.';
create index sync_runs_company_started_idx on public.sync_runs (company_id, started_at desc);

-- ----- S5.2.2 · The raw store -------------------------------------------------------------------

create table public.raw_records (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies (id) on delete cascade,
  source text not null check (source in ('quickbooks', 'stripe')),
  -- What kind of object: `invoice`, `customer`, `GeneralLedger` report, `ProfitAndLoss` report …
  object_type text not null check (char_length(object_type) between 1 and 80),
  source_id text not null check (char_length(source_id) between 1 and 300),
  payload jsonb not null,
  -- sha256 of the payload, as lower-case hex. The same object received twice is stored once.
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  sync_run_id uuid references public.sync_runs (id) on delete set null,
  received_at timestamptz not null default now(),
  -- Starts at 1; each changed copy of the same object gets the next number.
  version integer not null default 1 check (version >= 1),
  unique (company_id, source, object_type, source_id, payload_hash),
  unique (company_id, source, object_type, source_id, version)
);
comment on table public.raw_records is 'An exact copy of every API object as received (S5.2.2). Append-only: never changed.';
create index raw_records_lookup_idx on public.raw_records (company_id, source, object_type, source_id);

-- Append-only: a raw copy is never changed. (Deleting happens only with its company.)
create function private.raw_records_no_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'raw_records is append-only: store a new version instead of changing one';
end;
$$;
revoke all on function private.raw_records_no_update() from public;
create trigger raw_records_no_update before update on public.raw_records
  for each row execute function private.raw_records_no_update();

-- What period a company's data covers (the canonical `company` object's dates).
create table public.data_coverage (
  company_id uuid primary key references public.companies (id) on delete cascade,
  covered_from date,
  data_as_of date,
  updated_at timestamptz not null default now(),
  check (data_as_of is null or covered_from is null or data_as_of >= covered_from)
);
comment on table public.data_coverage is 'The first and last day a company''s data covers.';
create trigger data_coverage_set_updated_at
  before update on public.data_coverage
  for each row execute function private.set_updated_at();

-- ----- S5.2.3 · QuickBooks ------------------------------------------------------------------------

create table public.qb_accounts (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'quickbooks' check (source = 'quickbooks'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  name text not null,
  fully_qualified_name text not null,
  account_type text not null,
  account_sub_type text,
  classification text check (classification in ('Asset', 'Liability', 'Equity', 'Revenue', 'Expense')),
  parent_id text,
  cash_flow_class text not null check (cash_flow_class in ('cash', 'card', 'financing', 'setup', 'operating')),
  is_bank boolean not null default false,
  bank_needs_confirmation boolean not null default false,
  -- S5.2.6: Uncategorized Income/Expense/Asset and Ask My Accountant.
  is_uncategorised boolean not null default false,
  active boolean not null default true,
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);
comment on table public.qb_accounts is 'QuickBooks chart of accounts, cleaned (S5.2.3).';

create table public.qb_ledger_lines (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'quickbooks' check (source = 'quickbooks'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  txn_id text not null,
  txn_type text not null,
  txn_date date not null,
  doc_number text,
  account_id text not null,
  amount_cents bigint not null,
  balance_cents bigint,
  line_order integer not null,
  counterparty_id text,
  memo text,
  basis text not null default 'accrual' check (basis in ('accrual', 'cash')),
  -- S5.2.6: every line of a setup entry (one with a line on Opening Balance Equity).
  is_opening_balance boolean not null default false,
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);
comment on table public.qb_ledger_lines is 'One posting of the General Ledger report (S5.2.3). These drive the numbers.';
create index qb_ledger_lines_date_idx on public.qb_ledger_lines (company_id, txn_date);
create index qb_ledger_lines_account_idx on public.qb_ledger_lines (company_id, account_id, line_order);
create index qb_ledger_lines_txn_idx on public.qb_ledger_lines (company_id, txn_id);

create table public.qb_report_totals (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'quickbooks' check (source = 'quickbooks'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  report text not null check (report in ('ProfitAndLoss', 'BalanceSheet')),
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  row_key text not null check (row_key in (
    'total_income', 'total_cogs', 'total_expenses', 'total_other_income', 'total_other_expenses',
    'net_income', 'total_bank_accounts', 'account'
  )),
  account_id text,
  amount_cents bigint not null,
  basis text not null default 'accrual' check (basis in ('accrual', 'cash')),
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id),
  check ((row_key = 'account') = (account_id is not null))
);
comment on table public.qb_report_totals is 'Profit and Loss and Balance Sheet totals by month (S5.2.3). Used only to double-check.';
create index qb_report_totals_month_idx on public.qb_report_totals (company_id, report, month);

create table public.counterparties (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null check (source in ('quickbooks', 'stripe')),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  kind text not null check (kind in ('customer', 'vendor')),
  name text not null,
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);
comment on table public.counterparties is 'Customers and vendors across both sources (S5.2.5).';

-- ----- S5.2.4 · Stripe (the client's own Stripe, read only: never billing, ADR-0008) ---------------

create table public.stripe_customers (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'stripe' check (source = 'stripe'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  -- S5.2.6: false for test-mode records.
  livemode boolean not null,
  name text,
  created_date date not null,
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);

create table public.stripe_products (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'stripe' check (source = 'stripe'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  livemode boolean not null,
  name text not null,
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);

create table public.stripe_prices (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'stripe' check (source = 'stripe'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  livemode boolean not null,
  product_id text not null,
  unit_amount_cents bigint,
  price_type text not null check (price_type in ('recurring', 'one_time')),
  interval text check (interval in ('day', 'week', 'month', 'year')),
  interval_count integer check (interval_count is null or interval_count >= 1),
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);

create table public.stripe_subscriptions (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'stripe' check (source = 'stripe'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  livemode boolean not null,
  customer_id text not null,
  status text not null,
  price_id text,
  quantity integer not null default 1,
  start_date date not null,
  canceled_date date,
  ended_date date,
  discount_percent_off numeric(5, 2) check (discount_percent_off is null or discount_percent_off between 0 and 100),
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);
create index stripe_subscriptions_customer_idx on public.stripe_subscriptions (company_id, customer_id);

create table public.stripe_invoices (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'stripe' check (source = 'stripe'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  livemode boolean not null,
  customer_id text not null,
  subscription_id text,
  number text,
  status text not null check (status in ('draft', 'open', 'paid', 'uncollectible', 'void')),
  invoice_date date not null,
  paid_date date,
  subtotal_cents bigint not null,
  discount_cents bigint not null default 0,
  tax_cents bigint not null default 0,
  total_cents bigint not null,
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);
create index stripe_invoices_date_idx on public.stripe_invoices (company_id, invoice_date);

create table public.stripe_invoice_lines (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'stripe' check (source = 'stripe'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  livemode boolean not null,
  invoice_id text not null,
  customer_id text not null,
  subscription_id text,
  price_id text,
  product_id text,
  line_type text not null check (line_type in ('subscription', 'invoiceitem')),
  -- Only recurring subscription lines feed MRR (L13).
  is_recurring boolean not null,
  proration boolean not null default false,
  quantity integer not null default 1,
  amount_cents bigint not null,
  discount_cents bigint not null default 0,
  -- amount_cents − discount_cents. What MRR uses.
  amount_net_cents bigint not null,
  period_start_date date not null,
  period_end_date date not null,
  interval text check (interval in ('day', 'week', 'month', 'year')),
  interval_count integer check (interval_count is null or interval_count >= 1),
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id),
  check (amount_net_cents = amount_cents - discount_cents),
  check (period_end_date >= period_start_date)
);
comment on table public.stripe_invoice_lines is 'Stripe invoice lines (S5.2.4). Recurring subscription lines drive MRR.';
create index stripe_invoice_lines_period_idx on public.stripe_invoice_lines (company_id, period_start_date);
create index stripe_invoice_lines_subscription_idx on public.stripe_invoice_lines (company_id, subscription_id);

create table public.stripe_charges (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'stripe' check (source = 'stripe'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  livemode boolean not null,
  customer_id text,
  invoice_id text,
  amount_cents bigint not null,
  amount_refunded_cents bigint not null default 0,
  status text not null check (status in ('succeeded', 'failed', 'pending')),
  charge_date date not null,
  failure_code text,
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);
create index stripe_charges_date_idx on public.stripe_charges (company_id, charge_date);

create table public.stripe_refunds (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'stripe' check (source = 'stripe'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  livemode boolean not null,
  charge_id text,
  amount_cents bigint not null,
  status text not null,
  refund_date date not null,
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);

create table public.stripe_payouts (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'stripe' check (source = 'stripe'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  livemode boolean not null,
  amount_cents bigint not null,
  status text not null,
  created_date date not null,
  arrival_date date,
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);

create table public.stripe_balance_transactions (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  source text not null default 'stripe' check (source = 'stripe'),
  source_id text not null,
  currency text not null check (currency ~ '^[a-z]{3}$'),
  raw_ref text,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  livemode boolean not null,
  type text not null,
  amount_cents bigint not null,
  fee_cents bigint not null default 0,
  net_cents bigint not null,
  created_date date not null,
  available_on_date date,
  source_object_id text,
  payout_id text,
  is_non_usd boolean generated always as (currency <> 'usd') stored,
  primary key (company_id, id)
);
create index stripe_balance_transactions_date_idx on public.stripe_balance_transactions (company_id, created_date);

-- ----- S5.2.5 · Links between the two sources ------------------------------------------------------

create table public.record_links (
  company_id uuid not null references public.companies (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  -- V1 has one kind: a Stripe payout and the bank deposit it became in QuickBooks.
  kind text not null check (kind in ('stripe_payout_bank_deposit')),
  stripe_payout_id text not null,
  qb_txn_id text not null,
  synced_at timestamptz not null default now(),
  primary key (company_id, id)
);
comment on table public.record_links is 'Links between Stripe and QuickBooks records (S5.2.5).';

-- ----- S5.2.6 · Flags: indexes for the rows the engine leaves out ------------------------------------

create index qb_ledger_lines_non_usd_idx on public.qb_ledger_lines (company_id) where is_non_usd;
create index stripe_invoice_lines_non_usd_idx on public.stripe_invoice_lines (company_id) where is_non_usd;
create index stripe_invoice_lines_test_mode_idx on public.stripe_invoice_lines (company_id) where not livemode;
create index qb_accounts_uncategorised_idx on public.qb_accounts (company_id) where is_uncategorised;
create index qb_ledger_lines_opening_idx on public.qb_ledger_lines (company_id) where is_opening_balance;

-- ----- S5.2.7 · Who may read and write ---------------------------------------------------------------

-- Connection status and sync runs are not numbers: members and staff read them (the admin console
-- shows them). Everything else is the company's data: members read it, staff only with break-glass.
do $$
declare
  t text;
begin
  foreach t in array array['connections', 'sync_runs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (private.is_member(company_id) or private.is_staff())',
      t || '_select', t
    );
  end loop;

  foreach t in array array[
    'raw_records', 'data_coverage', 'qb_accounts', 'qb_ledger_lines', 'qb_report_totals', 'counterparties',
    'stripe_customers', 'stripe_products', 'stripe_prices', 'stripe_subscriptions', 'stripe_invoices',
    'stripe_invoice_lines', 'stripe_charges', 'stripe_refunds', 'stripe_payouts',
    'stripe_balance_transactions', 'record_links'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (private.can_read_company_data(company_id))',
      t || '_select', t
    );
  end loop;
end;
$$;
