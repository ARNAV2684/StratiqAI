-- ADR-0102 (rules 2026.12.05-2): QuickBooks `Fixed Asset` accounts (equipment, furniture, vehicles,
-- buildings) get their own cash-flow class, `investing`. Their money stays in Cash Burn and Cash Revenue
-- and leaves Operating Net Burn. `Other Asset` accounts stay `operating`.
-- packages/connectors/src/quickbooks/clean.ts (cashFlowClassOf) and packages/engine/src/types.ts
-- (CashFlowClass) must match this list.
alter table public.qb_accounts drop constraint qb_accounts_cash_flow_class_check;

alter table public.qb_accounts add constraint qb_accounts_cash_flow_class_check check (
  cash_flow_class in ('cash', 'card', 'financing', 'setup', 'investing', 'operating')
);

-- Accounts the cleaner already saved as operating move to the new class. Runs saved before this keep
-- their numbers (runs are never overwritten); the next run uses the new class.
update public.qb_accounts
   set cash_flow_class = 'investing'
 where account_type = 'Fixed Asset'
   and cash_flow_class = 'operating';
