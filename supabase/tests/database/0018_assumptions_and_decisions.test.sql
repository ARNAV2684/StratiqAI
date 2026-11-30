-- S10.1.1, S10.1.2, S10.1.4 · The what-if and decisions store (S10 chunk B). The five rules Arnav asked
-- the tests to prove (30 Nov 2026, "All five below"):
--   1. one company never reads another's what-ifs or history;
--   2. a saved version or history entry is never changed or deleted, by anyone;
--   3. only the owner or an admin can be named as saving a what-if or confirming a bank account;
--   4. every new row writes an audit entry, and it holds no reason, rate or amount;
--   5. a saved what-if line (`custom`) is kept only for the forecast's own numbers, never a card's.
-- (0011 also sweeps both tables: no company reaches another's rows.)
--
-- People: Acme's owner, admin, member and viewer; Globex's owner; one staff admin.
begin;
select plan(45);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('a0000000-0000-4000-8000-000000000002', 'admin@acme.test'),
  ('a0000000-0000-4000-8000-000000000003', 'member@acme.test'),
  ('a0000000-0000-4000-8000-000000000004', 'viewer@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test'),
  ('50000000-0000-4000-8000-000000000001', 'admin@staff.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a', 'admin'),
  ('a0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000a', 'member'),
  ('a0000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-00000000000a', 'viewer'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

insert into public.staff (user_id, role) values ('50000000-0000-4000-8000-000000000001', 'admin');

create temporary table saved (name text primary key, id uuid) on commit drop;
grant all on saved to service_role, authenticated;

-- Everything below is written by the server's own key, naming the person in its x-sq-actor header.
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

-- Two runs for Acme: one made by a what-if save, one nightly. One for Globex.
insert into saved values ('acme-custom-run', public.save_engine_run(
  '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"custom_saved","status":"succeeded",
    "as_of":"2026-11-19","rules_version":"2026.11.29-1","assumptions_version":"L13-L14+custom.v1",
    "input_hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}',
  '[{"metric":"available_cash","period":"as-of","scenario":"","value":73646149,"unit":"cents","label":"","sources":[]},
    {"metric":"forecast_ending_cash","period":"2026-12","scenario":"custom","value":61000000,"unit":"cents","label":"","sources":[]},
    {"metric":"projected_runway_status:runs_out","period":"as-of","scenario":"custom","value":1,"unit":"flag","label":"","sources":[]},
    {"metric":"forecast_hire_cost","period":"2026-12","scenario":"custom","value":2400000,"unit":"cents","label":"","sources":[]}]'
));
insert into saved values ('acme-nightly-run', public.save_engine_run(
  '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"nightly","status":"succeeded",
    "as_of":"2026-11-19","rules_version":"2026.11.29-1","assumptions_version":"L13-L14",
    "input_hash":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}',
  '[]'
));
insert into saved values ('globex-custom-run', public.save_engine_run(
  '{"company_id":"c0000000-0000-4000-8000-00000000000b","trigger":"custom_saved","status":"succeeded",
    "as_of":"2026-11-19","rules_version":"2026.11.29-1","assumptions_version":"L13-L14+custom.v1",
    "input_hash":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}',
  '[]'
));

-- ----- Saving versions -----------------------------------------------------------------------------------

with v as (
  insert into public.assumption_sets (company_id, version, revenue_growth_ppm, reason, created_by)
  values ('c0000000-0000-4000-8000-00000000000a', 1, 80000, 'Push sales harder after the launch',
          'a0000000-0000-4000-8000-000000000001')
  returning id
)
insert into saved select 'acme-v1', id from v;

select results_eq(
  $$ select version, revenue_growth_ppm, cost_growth_ppm, cap_first_year_ppm, cap_second_year_ppm, hires
       from public.assumption_sets where id = (select id from saved where name = 'acme-v1') $$,
  $$ values (1, 80000, null::integer, null::integer, null::integer, '[]'::jsonb) $$,
  'the owner saves version 1: their change kept, every input they didn''t touch left empty (follow Base, the standard caps, no hires)'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000002"}';
select lives_ok(
  $$ insert into public.assumption_sets (company_id, version, cap_first_year_ppm, hires, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 2, 150000,
             '[{"people":2,"monthly_cost_cents":1200000,"start_month":"2027-03"}]',
             'Hiring two engineers in March if the seed closes', 'a0000000-0000-4000-8000-000000000002') $$,
  'an admin saves version 2, with a hire line'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 3, 'Saved by the owner, filed under the admin',
             'a0000000-0000-4000-8000-000000000002') $$,
  '42501', null,
  'rule 4: the person the server acts for and the person on the row must be the same, so the audit never names someone else'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 3, 'A member tries', 'a0000000-0000-4000-8000-000000000003') $$,
  '42501', null,
  'rule 3: a member can''t be named as saving a what-if'
);
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000004"}';
select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 3, 'A viewer tries', 'a0000000-0000-4000-8000-000000000004') $$,
  '42501', null,
  'rule 3: nor a view-only person'
);
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

set local request.headers = '{"x-sq-actor":"b0000000-0000-4000-8000-000000000001"}';
select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 3, 'Another company''s owner tries',
             'b0000000-0000-4000-8000-000000000001') $$,
  '42501', null,
  'rule 3: nor another company''s owner'
);
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 2, 'Same number again', 'a0000000-0000-4000-8000-000000000001') $$,
  '23514', null,
  'a version number already taken is refused (two saves at once: the second must try again)'
);

select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 5, 'Skipping ahead', 'a0000000-0000-4000-8000-000000000001') $$,
  '23514', null,
  'versions go one above the last, never skipping'
);

select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 3, '   ', 'a0000000-0000-4000-8000-000000000001') $$,
  '23514', null,
  'a reason is required: a blank one is refused'
);

select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, hires, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 3,
             '[{"people":0,"monthly_cost_cents":1200000,"start_month":"2027-03"}]',
             'Nobody hired', 'a0000000-0000-4000-8000-000000000001') $$,
  '23514', null,
  'a hire line needs 1 person or more'
);

select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, hires, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 3,
             '[{"people":1,"monthly_cost_cents":"lots","start_month":"2027-03"}]',
             'A cost in words', 'a0000000-0000-4000-8000-000000000001') $$,
  '23514', null,
  'a hire line''s cost must be whole cents'
);

select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, hires, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 3,
             '[{"people":1,"monthly_cost_cents":500000,"start_month":"March"}]',
             'A month in words', 'a0000000-0000-4000-8000-000000000001') $$,
  '23514', null,
  'a hire line''s start month must be YYYY-MM'
);

select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, hires, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 3,
             '[{"people":1,"monthly_cost_cents":500000,"start_month":"2027-03","role":"engineer"}]',
             'An extra field', 'a0000000-0000-4000-8000-000000000001') $$,
  '23514', null,
  'a hire line holds exactly its three fields'
);

select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, cap_second_year_ppm, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 3, -1, 'A negative cap', 'a0000000-0000-4000-8000-000000000001') $$,
  '23514', null,
  'a cap below zero can''t be worked out, so it is refused'
);

set local request.headers = '{"x-sq-actor":"b0000000-0000-4000-8000-000000000001"}';
insert into public.assumption_sets (company_id, version, reason, created_by)
values ('c0000000-0000-4000-8000-00000000000b', 1, 'Globex''s own what-if', 'b0000000-0000-4000-8000-000000000001');
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

-- ----- The decisions history -------------------------------------------------------------------------------

with e as (
  insert into public.decision_events (company_id, kind, actor_id, reason, assumption_set_id, engine_run_id, changes, prediction)
  values ('c0000000-0000-4000-8000-00000000000a', 'assumptions_saved', 'a0000000-0000-4000-8000-000000000001',
          'Push sales harder after the launch', (select id from saved where name = 'acme-v1'),
          (select id from saved where name = 'acme-custom-run'), array['revenue_growth'],
          '{"as_of":"2026-11-19","custom":{"projected_runway_month":"2028-02"},"base":{"projected_runway_month":"2027-09"}}')
  returning id
)
insert into saved select 'acme-saved-event', id from e;

select results_eq(
  $$ select kind, changes, prediction -> 'custom' ->> 'projected_runway_month'
       from public.decision_events where id = (select id from saved where name = 'acme-saved-event') $$,
  $$ values ('assumptions_saved'::text, array['revenue_growth'], '2028-02'::text) $$,
  'a saved what-if goes into the history with its version, its run, the inputs that changed and Nova''s prediction'
);

select throws_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, reason, assumption_set_id, engine_run_id, changes, prediction)
     values ('c0000000-0000-4000-8000-00000000000a', 'assumptions_saved', 'a0000000-0000-4000-8000-000000000001',
             'Again', (select id from saved where name = 'acme-v1'), (select id from saved where name = 'acme-custom-run'),
             array['revenue_growth'], '{}') $$,
  '23505', null,
  'one history entry per saved version'
);

select throws_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, reason, assumption_set_id, engine_run_id, changes, prediction)
     values ('c0000000-0000-4000-8000-00000000000a', 'assumptions_saved', 'a0000000-0000-4000-8000-000000000001',
             'Pointing at a nightly run',
             (select id from public.assumption_sets where company_id = 'c0000000-0000-4000-8000-00000000000a' and version = 2),
             (select id from saved where name = 'acme-nightly-run'), array['hires'], '{}') $$,
  '23514', null,
  'a saved what-if must point at the run its save made, not a nightly one'
);

select throws_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, assumption_set_id, engine_run_id, changes, prediction)
     values ('c0000000-0000-4000-8000-00000000000a', 'assumptions_saved', 'a0000000-0000-4000-8000-000000000001',
             (select id from public.assumption_sets where company_id = 'c0000000-0000-4000-8000-00000000000a' and version = 2),
             (select id from saved where name = 'acme-custom-run'), array['hires'], '{}') $$,
  '23514', null,
  'a saved what-if needs its reason'
);

select throws_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, reason, assumption_set_id, engine_run_id, changes, prediction)
     values ('c0000000-0000-4000-8000-00000000000a', 'assumptions_saved', 'a0000000-0000-4000-8000-000000000001',
             'Changes carrying a value',
             (select id from public.assumption_sets where company_id = 'c0000000-0000-4000-8000-00000000000a' and version = 2),
             (select id from saved where name = 'acme-custom-run'), array['hires', '1200000'], '{}') $$,
  '23514', null,
  'the history names the inputs that changed, never their values'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select throws_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, reason, assumption_set_id, engine_run_id, changes, prediction)
     values ('c0000000-0000-4000-8000-00000000000a', 'assumptions_saved', 'a0000000-0000-4000-8000-000000000003',
             'A member tries',
             (select id from public.assumption_sets where company_id = 'c0000000-0000-4000-8000-00000000000a' and version = 2),
             (select id from saved where name = 'acme-custom-run'), array['hires'], '{}') $$,
  '42501', null,
  'rule 3: a member can''t be named on a saved what-if in the history either'
);
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000002"}';
select lives_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, subject_id, answer)
     values ('c0000000-0000-4000-8000-00000000000a', 'bank_account_confirmed', 'a0000000-0000-4000-8000-000000000002',
             'qb:account:35', true) $$,
  'an admin confirms a bank account: the account and the answer, with no reason needed'
);
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select throws_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, subject_id, answer)
     values ('c0000000-0000-4000-8000-00000000000a', 'bank_account_confirmed', 'a0000000-0000-4000-8000-000000000003',
             'qb:account:35', false) $$,
  '42501', null,
  'rule 3: a member can''t confirm a bank account'
);
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

select throws_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, subject_id, answer)
     values ('c0000000-0000-4000-8000-00000000000a', 'bank_account_confirmed', 'a0000000-0000-4000-8000-000000000001',
             'stripe:po:po_1', true) $$,
  '23514', null,
  'a confirmation names a QuickBooks account'
);

select throws_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, subject_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'bank_account_confirmed', 'a0000000-0000-4000-8000-000000000001',
             'qb:account:35') $$,
  '23514', null,
  'and carries the yes or no'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select lives_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, reason, subject_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'item_dismissed', 'a0000000-0000-4000-8000-000000000003',
             'We already know about this vendor', 'action-item-1') $$,
  'a dismissal is ready for S13: a member of the company dismisses an item with a reason'
);

select throws_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, subject_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'item_dismissed', 'a0000000-0000-4000-8000-000000000003',
             'action-item-2') $$,
  '23514', null,
  'a dismissal needs its reason'
);

set local request.headers = '{"x-sq-actor":"b0000000-0000-4000-8000-000000000001"}';
select throws_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, reason, subject_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'item_dismissed', 'b0000000-0000-4000-8000-000000000001',
             'Not my company', 'action-item-3') $$,
  '42501', null,
  'someone outside the company can''t dismiss its items'
);
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';

set local request.headers = '{"x-sq-actor":"b0000000-0000-4000-8000-000000000001"}';
insert into public.decision_events (company_id, kind, actor_id, subject_id, answer)
values ('c0000000-0000-4000-8000-00000000000b', 'bank_account_confirmed', 'b0000000-0000-4000-8000-000000000001',
        'qb:account:7', false);

-- ----- Rule 4: the audit log --------------------------------------------------------------------------------

select results_eq(
  $$ select action, actor_id, actor_type, details from public.audit_log
      where table_name = 'assumption_sets' and row_id = (select id from saved where name = 'acme-v1')::text $$,
  $$ values ('assumption_sets.insert'::text, 'a0000000-0000-4000-8000-000000000001'::uuid, 'service'::text, '{}'::jsonb) $$,
  'rule 4: a saved version writes an audit entry naming the person the server acted for, with no values in it'
);

select is(
  (select count(*)::int from public.audit_log
    where company_id = 'c0000000-0000-4000-8000-00000000000a'
      and action in ('assumption_sets.insert', 'decision_events.insert')),
  (select (select count(*) from public.assumption_sets where company_id = 'c0000000-0000-4000-8000-00000000000a')::int
        + (select count(*) from public.decision_events where company_id = 'c0000000-0000-4000-8000-00000000000a')::int),
  'rule 4: every new version and every history entry has its audit entry'
);

select is_empty(
  $$ select id from public.audit_log
      where action in ('assumption_sets.insert', 'decision_events.insert')
        and (details <> '{}'::jsonb
             or details::text like '%Push sales%' or details::text like '%80000%' or details::text like '%1200000%') $$,
  'rule 4: no audit entry holds a reason, a rate, an amount or a prediction'
);

-- ----- Rule 5: a saved what-if line, for the forecast's numbers only ------------------------------------------

select results_eq(
  $$ select metric, value from public.engine_results
      where run_id = (select id from saved where name = 'acme-custom-run') and scenario = 'custom' order by metric $$,
  $$ values ('forecast_ending_cash'::text, 61000000::bigint), ('forecast_hire_cost', 2400000),
            ('projected_runway_status:runs_out', 1) $$,
  'rule 5: a run keeps its what-if line under its own scenario, custom'
);

select throws_ok(
  $$ select public.save_engine_run(
       '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"custom_saved","status":"succeeded",
         "as_of":"2026-11-19","rules_version":"2026.11.29-1","assumptions_version":"L13-L14+custom.v2",
         "input_hash":"dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd"}',
       '[{"metric":"mrr","period":"2026-10","scenario":"custom","value":1,"unit":"cents","label":"","sources":[]}]') $$,
  '23514', null,
  'rule 5: a what-if can''t hold a card''s number (MRR)'
);

select throws_ok(
  $$ select public.save_engine_run(
       '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"custom_saved","status":"succeeded",
         "as_of":"2026-11-19","rules_version":"2026.11.29-1","assumptions_version":"L13-L14+custom.v2",
         "input_hash":"dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd"}',
       '[{"metric":"available_cash","period":"as-of","scenario":"custom","value":1,"unit":"cents","label":"","sources":[]}]') $$,
  '23514', null,
  'rule 5: nor today''s cash'
);

-- ----- Rule 2: never changed or deleted (tried as the database owner, who passes every grant and policy) ------

reset role;

select throws_ok(
  $$ update public.assumption_sets set reason = 'Rewritten' where id = (select id from saved where name = 'acme-v1') $$,
  'P0001', null,
  'rule 2: a saved version can''t be changed, even by the database owner'
);
select throws_ok(
  $$ delete from public.assumption_sets where id = (select id from saved where name = 'acme-v1') $$,
  'P0001', null,
  'rule 2: nor deleted'
);
select throws_ok(
  $$ update public.decision_events set prediction = '{}' where id = (select id from saved where name = 'acme-saved-event') $$,
  'P0001', null,
  'rule 2: a history entry can''t be changed (Nova''s prediction stays frozen)'
);
select throws_ok(
  $$ delete from public.decision_events where id = (select id from saved where name = 'acme-saved-event') $$,
  'P0001', null,
  'rule 2: nor deleted'
);

select throws_ok(
  $$ truncate public.decision_events $$,
  'P0001', null,
  'rule 2: nor emptied all at once, even by the database owner'
);

set local role service_role;
select throws_ok(
  $$ truncate public.assumption_sets $$,
  '42501', null,
  'rule 2: the server''s own key can only add and read: it can''t empty a table either'
);
reset role;

-- ----- Rule 1: who reads, who writes ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000004","role":"authenticated"}';

select results_eq(
  $$ select (select count(*)::int from public.assumption_sets), (select count(*)::int from public.decision_events),
            (select count(distinct company_id)::int from public.assumption_sets) $$,
  $$ values (2, 3, 1) $$,
  'rule 1: Acme''s view-only person reads all of Acme''s versions and history, and nothing of Globex''s'
);

select throws_ok(
  $$ insert into public.assumption_sets (company_id, version, reason, created_by)
     values ('c0000000-0000-4000-8000-00000000000a', 3, 'Straight from the browser', 'a0000000-0000-4000-8000-000000000001') $$,
  '42501', null,
  'nobody signed in writes a version directly, not even naming the owner: only the server does'
);

set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select throws_ok(
  $$ insert into public.decision_events (company_id, kind, actor_id, subject_id, answer)
     values ('c0000000-0000-4000-8000-00000000000a', 'bank_account_confirmed', 'a0000000-0000-4000-8000-000000000001',
             'qb:account:35', true) $$,
  '42501', null,
  'nor a history entry, even the owner'
);

set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  (select count(*)::int from public.decision_events where company_id = 'c0000000-0000-4000-8000-00000000000a'),
  0,
  'rule 1: Globex''s owner reads none of Acme''s history'
);

set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  (select count(*)::int from public.assumption_sets) + (select count(*)::int from public.decision_events),
  0,
  'rule 1: staff read none without an open break-glass access'
);

reset role;

delete from public.companies where id = 'c0000000-0000-4000-8000-00000000000b';
select is(
  (select count(*)::int from public.assumption_sets where company_id = 'c0000000-0000-4000-8000-00000000000b')
    + (select count(*)::int from public.decision_events where company_id = 'c0000000-0000-4000-8000-00000000000b'),
  0,
  'removing a company removes its versions and history (as the database owner)'
);

select * from finish();
rollback;
