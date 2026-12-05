-- ADR-0102 (rules 2026.12.05-2, 5 Dec 2026) · A QuickBooks account may be of cash-flow class
-- `investing`, and the class list still refuses anything else.
begin;
select plan(3);

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000b', 'Acme');

select lives_ok(
  $$ insert into public.qb_accounts (company_id, id, source_id, currency, name, fully_qualified_name, account_type, account_sub_type, cash_flow_class)
       values ('c0000000-0000-4000-8000-00000000000b', 'qb:account:9', '9', 'usd', 'Equipment', 'Equipment', 'Fixed Asset', 'MachineryAndEquipment', 'investing') $$,
  'a fixed-asset account can be investing'
);

select lives_ok(
  $$ insert into public.qb_accounts (company_id, id, source_id, currency, name, fully_qualified_name, account_type, account_sub_type, cash_flow_class)
       values ('c0000000-0000-4000-8000-00000000000b', 'qb:account:10', '10', 'usd', 'Deposits', 'Deposits', 'Other Asset', 'SecurityDeposits', 'operating') $$,
  'an other-asset account stays operating'
);

select throws_ok(
  $$ insert into public.qb_accounts (company_id, id, source_id, currency, name, fully_qualified_name, account_type, cash_flow_class)
       values ('c0000000-0000-4000-8000-00000000000b', 'qb:account:11', '11', 'usd', 'Odd', 'Odd', 'Fixed Asset', 'capital') $$,
  '23514', null,
  'any other class is refused'
);

select * from finish();
rollback;
