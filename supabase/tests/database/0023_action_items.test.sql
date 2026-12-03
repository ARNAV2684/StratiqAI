-- S13.2.1, S13.2.2 · The "Action required" list (S13 chunk D, Wave 4). What this proves:
--   1. only the server's own key writes, and it never deletes (the list is history);
--   2. one problem, one live item: a second open or dismissed item with the same key is refused, in the
--      same company only;
--   3. an item points only at its own company's runs, names its rule first in its key, and has a known
--      priority;
--   4. status moves forward only: open → dismissed (with a reason) → resolved, or open → resolved; a
--      dismissal is kept as made; a resolved item never changes, and a returning problem is a new item
--      (Arnav, 3 Dec 2026: "Close it, then a new one");
--   5. who reads: everyone in the company and staff on break-glass only; no other company, no one signed
--      out; nobody signed in writes;
--   6. the audit log has each item raised, dismissed and resolved, never a message, and a refresh is no
--      event;
--   7. the trigger function is not `security definer` (lesson E69).
--
-- Each `throws_ok` names the layer that refuses first (lesson E65): no grant → 42501; the one-live-item
-- index → 23505; a run of another company → 23503; a check or the update trigger → 23514.
--
-- People: Acme's owner and viewer; Globex's owner; one staff admin (no break-glass).
begin;
select plan(30);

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

-- One good engine run per company (every row names the same columns, lesson E84).
insert into public.engine_runs (id, company_id, trigger, status, as_of, rules_version, assumptions_version, input_hash) values
  ('e1000000-0000-4000-8000-00000000000a', 'c0000000-0000-4000-8000-00000000000a', 'nightly', 'succeeded',
   '2026-11-19', '2026.11.29-1', 'L13-L14', repeat('a', 64)),
  ('e1000000-0000-4000-8000-00000000000b', 'c0000000-0000-4000-8000-00000000000b', 'nightly', 'succeeded',
   '2026-11-19', '2026.11.29-1', 'L13-L14', repeat('b', 64));

-- ----- 1–3: the server's key raises items ----------------------------------------------------------------
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';

select lives_ok(
  $$ insert into public.action_items (id, company_id, rule, rule_version, checks_version, priority, problem_key,
                                      title, message, fix, view_target, in_email, first_seen_run_id, last_seen_run_id)
     values ('20000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'possible_duplicate', 1,
             'checks 2026.12.03-1', 'medium', 'possible_duplicate:1304|1310', 'Possible duplicate payment',
             'Two payments to Brightline Media of $6,000.00, 9 days apart.', 'Look at both in QuickBooks.',
             '{"kind":"records","metric":"possible_duplicate:1310","period":"as-of","scenario":""}', true,
             'e1000000-0000-4000-8000-00000000000a', 'e1000000-0000-4000-8000-00000000000a') $$,
  'rule 1: the checks job raises an item'
);

select throws_ok(
  $$ insert into public.action_items (company_id, rule, rule_version, checks_version, priority, problem_key,
                                      title, message, fix, view_target, in_email)
     values ('c0000000-0000-4000-8000-00000000000a', 'possible_duplicate', 1, 'checks 2026.12.03-1', 'medium',
             'possible_duplicate:1304|1310', 'Possible duplicate payment', 'Again.', 'Look.',
             '{"kind":"page","page":"cash"}', true) $$,
  '23505', null,
  'rule 2: a second open item for the same problem is refused'
);

select lives_ok(
  $$ insert into public.action_items (id, company_id, rule, rule_version, checks_version, priority, problem_key,
                                      title, message, fix, view_target, in_email, first_seen_run_id, last_seen_run_id)
     values ('20000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000b', 'possible_duplicate', 1,
             'checks 2026.12.03-1', 'medium', 'possible_duplicate:1304|1310', 'Possible duplicate payment',
             'Globex''s own pair.', 'Look at both in QuickBooks.', '{"kind":"page","page":"cash"}', true,
             'e1000000-0000-4000-8000-00000000000b', 'e1000000-0000-4000-8000-00000000000b') $$,
  'rule 2: the same key in another company is its own item'
);

select throws_ok(
  $$ insert into public.action_items (company_id, rule, rule_version, checks_version, priority, problem_key,
                                      title, message, fix, view_target, in_email, first_seen_run_id, last_seen_run_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'setup_entry', 1, 'checks 2026.12.03-1', 'low',
             'setup_entry:company', 'Setup entry', 'A message.', 'A fix.', '{"kind":"page","page":"cash"}', false,
             'e1000000-0000-4000-8000-00000000000b', 'e1000000-0000-4000-8000-00000000000b') $$,
  '23503', null,
  'rule 3: an item never points at another company''s run'
);

select throws_ok(
  $$ insert into public.action_items (company_id, rule, rule_version, checks_version, priority, problem_key,
                                      title, message, fix, view_target, in_email)
     values ('c0000000-0000-4000-8000-00000000000a', 'setup_entry', 1, 'checks 2026.12.03-1', 'low',
             'possible_duplicate:9', 'Setup entry', 'A message.', 'A fix.', '{"kind":"page","page":"cash"}', false) $$,
  '23514', null,
  'rule 3: the key names its own rule first'
);

select throws_ok(
  $$ insert into public.action_items (company_id, rule, rule_version, checks_version, priority, problem_key,
                                      title, message, fix, view_target, in_email)
     values ('c0000000-0000-4000-8000-00000000000a', 'setup_entry', 1, 'checks 2026.12.03-1', 'urgent',
             'setup_entry:company', 'Setup entry', 'A message.', 'A fix.', '{"kind":"page","page":"cash"}', false) $$,
  '23514', null,
  'rule 3: only high, medium, low or good news'
);

select throws_ok(
  $$ insert into public.action_items (company_id, rule, rule_version, checks_version, priority, problem_key,
                                      title, message, fix, view_target, in_email, status, dismissed_at)
     values ('c0000000-0000-4000-8000-00000000000a', 'setup_entry', 1, 'checks 2026.12.03-1', 'low',
             'setup_entry:company', 'Setup entry', 'A message.', 'A fix.', '{"kind":"page","page":"cash"}', false,
             'dismissed', now()) $$,
  '23514', null,
  'rule 4: a dismissal needs its reason'
);

-- ----- 4: status moves forward only ---------------------------------------------------------------------
select lives_ok(
  $$ update public.action_items
        set message = 'Two payments to Brightline Media of $6,000.00, 9 days apart (May 7 and May 16).',
            last_seen_at = clock_timestamp(), last_seen_run_id = 'e1000000-0000-4000-8000-00000000000a'
      where id = '20000000-0000-4000-8000-000000000001' $$,
  'rule 4: the next run sees it again and refreshes its words'
);

select lives_ok(
  $$ update public.action_items
        set status = 'dismissed', dismissed_at = clock_timestamp(),
            dismissed_by = 'a0000000-0000-4000-8000-000000000001', dismiss_reason = 'Both checks are real.'
      where id = '20000000-0000-4000-8000-000000000001' $$,
  'rule 4: an open item is dismissed with a reason'
);

select throws_ok(
  $$ insert into public.action_items (company_id, rule, rule_version, checks_version, priority, problem_key,
                                      title, message, fix, view_target, in_email)
     values ('c0000000-0000-4000-8000-00000000000a', 'possible_duplicate', 1, 'checks 2026.12.03-1', 'medium',
             'possible_duplicate:1304|1310', 'Possible duplicate payment', 'Again.', 'Look.',
             '{"kind":"page","page":"cash"}', true) $$,
  '23505', null,
  'rule 2: while it is dismissed, the same problem raises no second item'
);

select throws_ok(
  $$ update public.action_items set status = 'open', dismissed_at = null, dismissed_by = null, dismiss_reason = null
      where id = '20000000-0000-4000-8000-000000000001' $$,
  '23514', null,
  'rule 4: a dismissed item is never opened again'
);

select throws_ok(
  $$ update public.action_items set dismiss_reason = 'Changed my mind.'
      where id = '20000000-0000-4000-8000-000000000001' $$,
  '23514', null,
  'rule 4: a dismissal is kept as it was made'
);

select throws_ok(
  $$ update public.action_items set problem_key = 'possible_duplicate:1|2'
      where id = '20000000-0000-4000-8000-000000000002' $$,
  '23514', null,
  'rule 4: an item keeps the problem it is about'
);

select lives_ok(
  $$ update public.action_items set status = 'resolved', resolved_at = clock_timestamp()
      where id = '20000000-0000-4000-8000-000000000001' $$,
  'rule 4: when the problem goes away, the dismissed item resolves'
);

select is(
  (select dismiss_reason from public.action_items where id = '20000000-0000-4000-8000-000000000001'),
  'Both checks are real.',
  'rule 4: a resolved item keeps its dismissal'
);

select throws_ok(
  $$ update public.action_items set message = 'Something else.'
      where id = '20000000-0000-4000-8000-000000000001' $$,
  '23514', null,
  'rule 4: a resolved item never changes'
);

select lives_ok(
  $$ insert into public.action_items (id, company_id, rule, rule_version, checks_version, priority, problem_key,
                                      title, message, fix, view_target, in_email)
     values ('20000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000a', 'possible_duplicate', 1,
             'checks 2026.12.03-1', 'medium', 'possible_duplicate:1304|1310', 'Possible duplicate payment',
             'Back again.', 'Look at both in QuickBooks.', '{"kind":"page","page":"cash"}', true) $$,
  'rule 4: when the same problem comes back later, it is a new item'
);

select lives_ok(
  $$ update public.action_items set status = 'resolved', resolved_at = clock_timestamp()
      where id = '20000000-0000-4000-8000-000000000002' $$,
  'rule 4: an open item resolves when the problem goes away'
);

select throws_ok(
  $$ delete from public.action_items where id = '20000000-0000-4000-8000-000000000003' $$,
  '42501', null,
  'rule 1: not even the server deletes an item'
);

-- ----- 5: who reads -------------------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select set_eq(
  $$ select id from public.action_items $$,
  array['20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003']::uuid[],
  'rule 5: Acme''s owner sees Acme''s items, and only those'
);

select throws_ok(
  $$ insert into public.action_items (company_id, rule, rule_version, checks_version, priority, problem_key,
                                      title, message, fix, view_target, in_email)
     values ('c0000000-0000-4000-8000-00000000000a', 'setup_entry', 1, 'checks 2026.12.03-1', 'low',
             'setup_entry:company', 'Setup entry', 'A message.', 'A fix.', '{"kind":"page","page":"cash"}', false) $$,
  '42501', null,
  'rule 5: a signed-in owner can''t raise an item'
);

select throws_ok(
  $$ update public.action_items set status = 'resolved', resolved_at = now()
      where id = '20000000-0000-4000-8000-000000000003' $$,
  '42501', null,
  'rule 5: a signed-in owner can''t change an item directly'
);

set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}';
select is(
  (select count(*)::int from public.action_items), 2,
  'rule 5: Acme''s viewer sees Acme''s items too'
);

set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select set_eq(
  $$ select id from public.action_items $$,
  array['20000000-0000-4000-8000-000000000002']::uuid[],
  'rule 5: Globex''s owner sees only Globex''s item'
);

set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is_empty(
  $$ select id from public.action_items $$,
  'rule 5: staff see nothing without break-glass'
);

reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok(
  $$ select id from public.action_items $$,
  '42501', null,
  'rule 5: a signed-out visitor can''t read the list'
);

-- ----- 6: the audit log ---------------------------------------------------------------------------------
reset role;
select is(
  (select array_agg(action order by id) from public.audit_log
    where table_name = 'action_items' and row_id = '20000000-0000-4000-8000-000000000001'),
  array['action_items.insert', 'action_items.update', 'action_items.update'],
  'rule 6: raised, dismissed and resolved; the refresh is no event'
);

select ok(
  (select details -> 'status' ->> 'to' from public.audit_log
    where table_name = 'action_items' and row_id = '20000000-0000-4000-8000-000000000001'
    order by id desc limit 1) = 'resolved',
  'rule 6: the audit log shows it resolved'
);

select ok(
  not exists (
    select 1 from public.audit_log
     where table_name = 'action_items'
       and (details::text ilike '%Brightline%' or details::text ilike '%real%' or details::text ilike '%6,000%')
  ),
  'rule 6: the audit log never holds a message or a reason'
);

-- ----- 7: no security definer --------------------------------------------------------------------------
select is(
  (select prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname = 'action_items_check_update'),
  false,
  'rule 7: the update rule runs with the caller''s rights (E69)'
);

select * from finish();
rollback;
