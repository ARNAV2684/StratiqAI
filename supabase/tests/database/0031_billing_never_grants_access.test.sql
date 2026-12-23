-- Security sprint SEC2.F · Billing never grants access: buying or changing a plan opens no company's data.
-- Only an accepted invite does. Acme is a client (Olga its owner). Pat is a CFO who owns their own firm, on
-- a paid plan, and wants to work for Acme.
begin;
select plan(13);

-- ----- The rules themselves ----------------------------------------------------------------------
create function pg_temp.policies_that_look_at_billing() returns bigint language sql as $$
  select count(*) from pg_policies
  where coalesce(qual, '') || ' ' || coalesce(with_check, '') ~* '\m(plan_code|billing_\w*)'
$$;

select is(pg_temp.policies_that_look_at_billing(), 0::bigint, 'no access rule looks at a plan or at billing');

-- The check above is worth something only if it catches a bad rule: plant one, see it caught, take it out.
create policy planted_paid_plan_opens_company on public.companies
  for select to authenticated using (plan_code is not null);
select is(pg_temp.policies_that_look_at_billing(), 1::bigint, 'a planted "paid companies are visible" rule is caught');
drop policy planted_paid_plan_opens_company on public.companies;

select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.prorettype = 'boolean'::regtype
      and p.prosrc ~* '\m(plan_code|billing_\w*)'),
  0::bigint,
  'no access helper (is_member, has_role, can_read_company_data and the rest) looks at them either'
);
select is(
  -- System names sort by their own rules; `collate` makes them ordinary text so they can be compared.
  (select string_agg(p.proname::text collate "default", ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private')
        and p.prosrc ~* '(insert\s+into|update)\s+(public\.)?memberships\M'),
  'accept_invites_for',
  'accepting an invite is the only thing in the database that creates or changes a membership'
);
select is(
  -- System names sort by their own rules; `collate` makes them ordinary text so they can be compared.
  (select string_agg(p.proname::text collate "default", ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private')
        and p.prosrc ~* 'insert\s+into\s+(public\.)?invites\M'),
  'convert_lead_to_client',
  'and only StratiqAI staff converting a lead creates an invite there'
);

-- ----- What a person sees ------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-0000000000f1', 'olga@acme.test'),
  ('cf000000-0000-4000-8000-0000000000f2', 'pat@cfo.test'),
  ('50000000-0000-4000-8000-0000000000f3', 'sales@staff.test');
insert into public.staff (user_id, role, active) values
  ('50000000-0000-4000-8000-0000000000f3', 'sales', true);
insert into public.companies (id, name, plan_code) values
  ('c0000000-0000-4000-8000-0000000000fa', 'Acme', null),
  ('c0000000-0000-4000-8000-0000000000fb', 'Pat CFO Services', 'standard');
insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-0000000000f1', 'c0000000-0000-4000-8000-0000000000fa', 'owner'),
  ('cf000000-0000-4000-8000-0000000000f2', 'c0000000-0000-4000-8000-0000000000fb', 'owner');
insert into public.qb_accounts (company_id, id, source_id, currency, name, fully_qualified_name, account_type, cash_flow_class)
  values ('c0000000-0000-4000-8000-0000000000fa', 'qb:account:1', '1', 'usd', 'Checking', 'Checking', 'Bank', 'cash');

-- Everything of Acme's the signed-in person can read: the company itself and its books.
create function pg_temp.acme_rows_seen() returns bigint language sql as $$
  select (select count(*) from public.companies where id = 'c0000000-0000-4000-8000-0000000000fa')
       + (select count(*) from public.qb_accounts where company_id = 'c0000000-0000-4000-8000-0000000000fa')
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-0000000000f1","role":"authenticated"}';
select is(pg_temp.acme_rows_seen(), 2::bigint, 'the owner reads Acme with no plan at all: access doesn''t need one');
set local request.jwt.claims = '{"sub":"cf000000-0000-4000-8000-0000000000f2","role":"authenticated"}';
select is(pg_temp.acme_rows_seen(), 0::bigint, 'a CFO firm''s own paid plan shows it nothing of a client');
reset role;

set local request.jwt.claims = '';
update public.companies set plan_code = 'design-partner' where id = 'c0000000-0000-4000-8000-0000000000fa';
set local role authenticated;
set local request.jwt.claims = '{"sub":"cf000000-0000-4000-8000-0000000000f2","role":"authenticated"}';
select is(pg_temp.acme_rows_seen(), 0::bigint, 'nor does the client being on the design-partner plan');
reset role;

set local request.jwt.claims = '';
update public.companies set plan_code = 'early-bird' where id = 'c0000000-0000-4000-8000-0000000000fa';
set local role authenticated;
set local request.jwt.claims = '{"sub":"cf000000-0000-4000-8000-0000000000f2","role":"authenticated"}';
select is(pg_temp.acme_rows_seen(), 0::bigint, 'nor on early-bird');
reset role;

set local request.jwt.claims = '';
update public.companies set plan_code = 'standard' where id = 'c0000000-0000-4000-8000-0000000000fa';
set local role authenticated;
set local request.jwt.claims = '{"sub":"cf000000-0000-4000-8000-0000000000f2","role":"authenticated"}';
select is(pg_temp.acme_rows_seen(), 0::bigint, 'nor on standard');
reset role;
set local request.jwt.claims = '';

-- ----- Choosing a plan at the sale ---------------------------------------------------------------
insert into public.leads (id, name, work_email, company, stage) values
  ('1ead0000-0000-4000-8000-0000000000f4', 'Lena Lead', 'lena@lead.test', 'LeadCo', 'seed');
create temp table sold as
  select * from public.convert_lead_to_client(
    '50000000-0000-4000-8000-0000000000f3', '1ead0000-0000-4000-8000-0000000000f4', 'standard');
select is(
  (select count(*) from public.memberships m join sold on sold.company_id = m.company_id),
  0::bigint,
  'selling a plan puts nobody in the company: its founder still has to accept the invite'
);

-- ----- What does open a company ------------------------------------------------------------------
update public.companies set plan_code = null where id = 'c0000000-0000-4000-8000-0000000000fa';
insert into public.invites (email, company_id, role) values
  ('pat@cfo.test', 'c0000000-0000-4000-8000-0000000000fa', 'advisor');
select is(
  public.accept_invites_for('cf000000-0000-4000-8000-0000000000f2'),
  1,
  'Pat accepts Acme''s invite'
);
set local role authenticated;
set local request.jwt.claims = '{"sub":"cf000000-0000-4000-8000-0000000000f2","role":"authenticated"}';
select is(pg_temp.acme_rows_seen(), 2::bigint, 'and only that opens Acme, plan or no plan');
reset role;

select * from finish();
rollback;
