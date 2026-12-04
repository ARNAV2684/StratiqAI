-- S3.6.1 · One company can never reach another's rows, in EVERY company table.
--
-- The other files test each table by name. This one finds the tables itself: every table in
-- `public` with a `company_id` column, plus `companies` (keyed by `id`). So a table added in a
-- later sprint is covered the day it lands, and if it has no Globex row to test against, the
-- second check below fails and names it: add a fixture row for it here.
--
-- People: A-owner and A-viewer in Acme; B-owner in Globex; one staff admin (for break-glass rows).
begin;
select plan(9);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('a0000000-0000-4000-8000-000000000002', 'viewer@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test'),
  ('50000000-0000-4000-8000-000000000001', 'admin@staff.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a', 'viewer'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

insert into public.staff (user_id, role) values ('50000000-0000-4000-8000-000000000001', 'admin');

-- At least one row per company in every company table. Add a line here when a new table lands.
insert into public.invites (email, company_id, role) values
  ('new@acme.test', 'c0000000-0000-4000-8000-00000000000a', 'member'),
  ('new@globex.test', 'c0000000-0000-4000-8000-00000000000b', 'member');
insert into public.break_glass_access (staff_user_id, company_id, reason, expires_at) values
  ('50000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'Support ticket about Acme numbers', now() + interval '1 hour'),
  ('50000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'Support ticket about Globex numbers', now() + interval '1 hour');
insert into public.audit_log (actor_type, action, company_id) values
  ('system', 'test.acme_event', 'c0000000-0000-4000-8000-00000000000a'),
  ('system', 'test.globex_event', 'c0000000-0000-4000-8000-00000000000b');

-- S5.2: one row of each company's data in every data table.
do $$
declare
  c uuid;
begin
  foreach c in array array['c0000000-0000-4000-8000-00000000000a', 'c0000000-0000-4000-8000-00000000000b']::uuid[] loop
    insert into public.connections (company_id, source) values (c, 'quickbooks');
    insert into public.sync_runs (company_id, source, kind) values (c, 'quickbooks', 'first_load');
    insert into public.raw_records (company_id, source, object_type, source_id, payload, payload_hash)
      values (c, 'stripe', 'customer', 'cus_1', '{"id":"cus_1"}', repeat('a', 64));
    insert into public.data_coverage (company_id, covered_from, data_as_of) values (c, '2024-11-01', '2026-11-19');
    insert into public.sync_cursors (company_id, source, job, step) values (c, 'stripe', 'first-load', 'invoice');
    insert into public.qb_accounts (company_id, id, source_id, currency, name, fully_qualified_name, account_type, cash_flow_class)
      values (c, 'qb:account:1', '1', 'usd', 'Checking', 'Checking', 'Bank', 'cash');
    insert into public.qb_ledger_lines (company_id, id, source_id, currency, txn_id, txn_type, txn_date, account_id, amount_cents, line_order)
      values (c, 'qb:line:1:1:1', '1:1:1', 'usd', 'qb:txn:1', 'Deposit', '2026-10-01', 'qb:account:1', 100000, 1);
    insert into public.qb_report_totals (company_id, id, source_id, currency, report, month, row_key, amount_cents)
      values (c, 'qb:report:pl:2026-10:net', 'pl:2026-10:net', 'usd', 'ProfitAndLoss', '2026-10', 'net_income', 5000);
    insert into public.counterparties (company_id, id, source, source_id, currency, kind, name)
      values (c, 'qb:vendor:1', 'quickbooks', '1', 'usd', 'vendor', 'A vendor');
    insert into public.stripe_customers (company_id, id, source_id, currency, livemode, name, created_date)
      values (c, 'stripe:cus:cus_1', 'cus_1', 'usd', false, 'A customer', '2025-01-01');
    insert into public.stripe_products (company_id, id, source_id, currency, livemode, name)
      values (c, 'stripe:prod:prod_1', 'prod_1', 'usd', false, 'Plan');
    insert into public.stripe_prices (company_id, id, source_id, currency, livemode, product_id, unit_amount_cents, price_type, interval, interval_count)
      values (c, 'stripe:price:price_1', 'price_1', 'usd', false, 'stripe:prod:prod_1', 90000, 'recurring', 'month', 1);
    insert into public.stripe_subscriptions (company_id, id, source_id, currency, livemode, customer_id, status, price_id, start_date)
      values (c, 'stripe:sub:sub_1', 'sub_1', 'usd', false, 'stripe:cus:cus_1', 'active', 'stripe:price:price_1', '2025-01-16');
    insert into public.stripe_invoices (company_id, id, source_id, currency, livemode, customer_id, status, invoice_date, subtotal_cents, total_cents)
      values (c, 'stripe:in:in_1', 'in_1', 'usd', false, 'stripe:cus:cus_1', 'paid', '2026-10-16', 90000, 90000);
    insert into public.stripe_invoice_lines (company_id, id, source_id, currency, livemode, invoice_id, customer_id, line_type, is_recurring,
        amount_cents, amount_net_cents, period_start_date, period_end_date)
      values (c, 'stripe:il:il_1', 'il_1', 'usd', false, 'stripe:in:in_1', 'stripe:cus:cus_1', 'subscription', true,
        90000, 90000, '2026-10-16', '2026-11-16');
    insert into public.stripe_charges (company_id, id, source_id, currency, livemode, amount_cents, status, charge_date)
      values (c, 'stripe:ch:ch_1', 'ch_1', 'usd', false, 90000, 'succeeded', '2026-10-16');
    insert into public.stripe_refunds (company_id, id, source_id, currency, livemode, amount_cents, status, refund_date)
      values (c, 'stripe:re:re_1', 're_1', 'usd', false, 5000, 'succeeded', '2026-10-20');
    insert into public.stripe_payouts (company_id, id, source_id, currency, livemode, amount_cents, status, created_date)
      values (c, 'stripe:po:po_1', 'po_1', 'usd', false, 86910, 'paid', '2026-10-20');
    insert into public.stripe_balance_transactions (company_id, id, source_id, currency, livemode, type, amount_cents, fee_cents, net_cents, created_date)
      values (c, 'stripe:txn:txn_1', 'txn_1', 'usd', false, 'charge', 90000, 3090, 86910, '2026-10-16');
    insert into public.record_links (company_id, id, kind, stripe_payout_id, qb_txn_id)
      values (c, 'link:po_1', 'stripe_payout_bank_deposit', 'stripe:po:po_1', 'qb:txn:1');
    -- S8.4: one saved engine run, with one result and its source (engine_runs, engine_results, result_sources).
    perform public.save_engine_run(
      jsonb_build_object('company_id', c, 'trigger', 'nightly', 'status', 'succeeded', 'as_of', '2026-11-19',
        'rules_version', '2026.11.20-1', 'assumptions_version', 'L13-L14', 'input_hash', repeat('a', 64)),
      '[{"metric":"mrr","period":"2026-10","scenario":"","value":1,"unit":"cents","label":"","sources":["qb:line:1:1:1"]}]'
    );
    -- S10.1: one saved what-if version and its history entry (assumption_sets, decision_events), saved by the
    -- company's owner, with the run its save made.
    insert into public.assumption_sets (company_id, version, revenue_growth_ppm, reason, created_by)
      values (c, 1, 80000, 'A what-if',
        case when c = 'c0000000-0000-4000-8000-00000000000a'::uuid
             then 'a0000000-0000-4000-8000-000000000001'::uuid
             else 'b0000000-0000-4000-8000-000000000001'::uuid end);
    insert into public.decision_events (company_id, kind, actor_id, reason, assumption_set_id, engine_run_id, changes, prediction)
      values (c, 'assumptions_saved',
        case when c = 'c0000000-0000-4000-8000-00000000000a'::uuid
             then 'a0000000-0000-4000-8000-000000000001'::uuid
             else 'b0000000-0000-4000-8000-000000000001'::uuid end,
        'A what-if', (select id from public.assumption_sets where company_id = c and version = 1),
        public.save_engine_run(
          jsonb_build_object('company_id', c, 'trigger', 'custom_saved', 'status', 'succeeded', 'as_of', '2026-11-19',
            'rules_version', '2026.11.20-1', 'assumptions_version', 'L13-L14+custom.v1', 'input_hash', repeat('b', 64)),
          '[{"metric":"forecast_ending_cash","period":"2026-12","scenario":"custom","value":1,"unit":"cents","label":"","sources":[]}]'
        ),
        array['revenue_growth'], '{}');
    -- S11.5.1: one chat with a question and an answer, and the question's cost record (conversations,
    -- conversation_messages, nova_usage), the owner's.
    insert into public.conversations (company_id, user_id, title)
      values (c,
        case when c = 'c0000000-0000-4000-8000-00000000000a'::uuid
             then 'a0000000-0000-4000-8000-000000000001'::uuid
             else 'b0000000-0000-4000-8000-000000000001'::uuid end,
        'How long is my runway?');
    insert into public.conversation_messages (conversation_id, company_id, role, content)
      values ((select id from public.conversations where company_id = c), c, 'user', 'How long is my runway?');
    insert into public.conversation_messages (conversation_id, company_id, role, content, answer, fact_packs, run_ids)
      values ((select id from public.conversations where company_id = c), c, 'assistant', 'A year.', '{}', '[]', '{}');
    insert into public.nova_usage (company_id, user_id, model)
      values (c,
        case when c = 'c0000000-0000-4000-8000-00000000000a'::uuid
             then 'a0000000-0000-4000-8000-000000000001'::uuid
             else 'b0000000-0000-4000-8000-000000000001'::uuid end,
        'stand-in-v1');
    -- S11.4.5, S11.3.4: the owner's thumb on that answer, and one blocked draft in that chat
    -- (nova_answer_feedback, nova_checker_failures).
    insert into public.nova_answer_feedback (company_id, message_id, user_id, rating)
      values (c,
        (select id from public.conversation_messages where company_id = c and role = 'assistant'),
        case when c = 'c0000000-0000-4000-8000-00000000000a'::uuid
             then 'a0000000-0000-4000-8000-000000000001'::uuid
             else 'b0000000-0000-4000-8000-000000000001'::uuid end,
        'up');
    insert into public.nova_checker_failures (company_id, conversation_id, question, draft, failures, attempt, model, prompt_version)
      values (c, (select id from public.conversations where company_id = c), 'How long is my runway?', 'Two years.',
        '[{"text":"Two years"}]', 1, 'stand-in-v1', 'nova.v3');
    -- S12.1.2: one kept memory (memories), the owner's, from the Memory page.
    insert into public.memories (company_id, kind, status, body, source_kind, author_kind, author_user_id)
      values (c, 'context', 'confirmed', 'We sell annual plans', 'memory_page', 'member',
        case when c = 'c0000000-0000-4000-8000-00000000000a'::uuid
             then 'a0000000-0000-4000-8000-000000000001'::uuid
             else 'b0000000-0000-4000-8000-000000000001'::uuid end);
    -- S12.4.2: the company's memory switch (memory_settings), set by its owner: a write must name a person.
    perform set_config('request.headers',
      json_build_object('x-sq-actor',
        case when c = 'c0000000-0000-4000-8000-00000000000a'::uuid
             then 'a0000000-0000-4000-8000-000000000001'
             else 'b0000000-0000-4000-8000-000000000001' end)::text,
      true);
    insert into public.memory_settings (company_id, paused) values (c, false);
    perform set_config('request.headers', '', true);
    -- S13.2.1: one open item on the Action required list (action_items).
    insert into public.action_items (company_id, rule, rule_version, checks_version, priority, problem_key,
                                     title, message, fix, view_target, in_email)
      values (c, 'setup_entry', 1, 'checks 2026.12.03-1', 'low', 'setup_entry:company',
        'Your books start with a setup entry', 'Your books start with an opening-balance entry.',
        'Nothing to fix.', '{"kind":"page","page":"cash"}', false);
  end loop;
end;
$$;

-- Every company table, found from the catalogue (not from a hand-written list).
create function public.zz_company_tables()
returns table (table_name text, company_column text)
language sql stable
begin atomic
  select c.relname::text, 'id'::text
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and c.relname = 'companies'
  union all
  select c.relname::text, 'company_id'::text
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'company_id' and not a.attisdropped
   where n.nspname = 'public' and c.relkind = 'r' and c.relname not like 'zz\_%';
end;

-- For one company, what the CALLER can do to its rows in each company table: how many they can
-- see and, with try_writes, change and delete. Anything the database refuses outright (no grant,
-- a blocking trigger) counts as 0. Writes happen inside this test's transaction and roll back.
-- Never call it with try_writes as the database owner: that role passes every rule and would
-- really delete the rows the later checks need.
create function public.zz_reach(target uuid, try_writes boolean default true)
returns table (table_name text, visible int, updated int, deleted int)
language plpgsql
as $$
declare
  t record;
begin
  for t in select * from public.zz_company_tables() loop
    table_name := t.table_name;
    visible := 0;
    updated := 0;
    deleted := 0;

    begin
      execute format('select count(*)::int from public.%I where %I = $1', t.table_name, t.company_column)
        into visible using target;
    exception when others then
      visible := 0;
    end;

    if try_writes then
      begin
        execute format(
          'with w as (update public.%I set %I = %I where %I = $1 returning 1) select count(*)::int from w',
          t.table_name, t.company_column, t.company_column, t.company_column
        ) into updated using target;
      exception when others then
        updated := 0;
      end;

      begin
        execute format(
          'with w as (delete from public.%I where %I = $1 returning 1) select count(*)::int from w',
          t.table_name, t.company_column
        ) into deleted using target;
      exception when others then
        deleted := 0;
      end;
    end if;

    return next;
  end loop;
end;
$$;

-- ----- As the database owner: the sweep finds the tables, and every one has rows to test -------

select ok(
  (select array_agg(table_name order by table_name) from public.zz_company_tables())
    @> array['audit_log', 'break_glass_access', 'companies', 'invites', 'memberships'],
  'the sweep finds every company table there is today'
);

select is_empty(
  $$ select t.table_name from public.zz_company_tables() t
      join public.zz_reach('c0000000-0000-4000-8000-00000000000b', false) r using (table_name)
     where r.visible = 0 $$,
  'every company table has a Globex row to test against (a new table needs a fixture row here)'
);

-- ----- Acme's owner ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select ok(
  (select visible from public.zz_reach('c0000000-0000-4000-8000-00000000000a', false) where table_name = 'memberships') > 0,
  'the sweep can see a company''s own rows (so a zero below means blocked, not broken)'
);

select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000b') where visible > 0 $$,
  'Acme''s owner reads none of Globex''s rows, in any company table'
);
select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000b') where updated > 0 $$,
  'Acme''s owner changes none of Globex''s rows, in any company table'
);
select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000b') where deleted > 0 $$,
  'Acme''s owner deletes none of Globex''s rows, in any company table'
);

-- ----- Acme's viewer --------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}';

select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000b')
      where visible > 0 or updated > 0 or deleted > 0 $$,
  'Acme''s viewer can''t read, change or delete any of Globex''s rows'
);

-- ----- Globex's owner, the other way round ------------------------------------------------------
set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000a')
      where visible > 0 or updated > 0 or deleted > 0 $$,
  'Globex''s owner can''t read, change or delete any of Acme''s rows'
);

-- ----- Signed out -------------------------------------------------------------------------------
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select is_empty(
  $$ select table_name from public.zz_reach('c0000000-0000-4000-8000-00000000000b')
      where visible > 0 or updated > 0 or deleted > 0 $$,
  'a signed-out visitor can''t read, change or delete any company''s rows'
);

select * from finish();
rollback;
