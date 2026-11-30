-- S10.2.2, S10.6.3 · Saving a what-if with a reason (S10 chunk D). Arnav's test points (30 Nov 2026, "All
-- five below"), the database's share:
--   1. the version, the run, the history entry and Nova's prediction are written together or not at all;
--      only the owner or an admin saves; a version number that is taken is refused, so the server tries
--      again;
--   3. the stored prediction is the saved run's own what-if line (and Base's), worked out by hand below.
--
-- People: Acme's owner, admin and member; Globex's owner.
begin;
select plan(34);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('a0000000-0000-4000-8000-000000000002', 'admin@acme.test'),
  ('a0000000-0000-4000-8000-000000000003', 'member@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a', 'admin'),
  ('a0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000a', 'member'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

create temporary table saved (name text primary key, body jsonb) on commit drop;
create temporary table fixture (name text primary key, body jsonb) on commit drop;
grant all on saved, fixture to service_role, authenticated, anon;

-- A run's what-if line and Base line, as the engine saves them (result-rows.ts). By hand:
--   the what-if runs out of money in August 2027, the 10th forecast month (the as-of month counts as the
--   first, as the engine counts it); its lowest balance is -$1,500.00,
--   in August 2027. Base lasts more than 24 months (no runway month); its lowest balance is $500,000.00,
--   in November 2026.
insert into fixture values ('results', '[
  {"metric":"available_cash","period":"as-of","scenario":"","value":73646149,"unit":"cents","label":"","sources":[]},
  {"metric":"projected_runway_status:more_than_24_months","period":"as-of","scenario":"base","value":1,"unit":"flag","label":"","sources":[]},
  {"metric":"projected_runway_month","period":"as-of","scenario":"base","value":null,"unit":"unavailable","label":"","sources":[]},
  {"metric":"projected_runway_months_from_now","period":"as-of","scenario":"base","value":null,"unit":"unavailable","label":"","sources":[]},
  {"metric":"lowest_projected_balance","period":"as-of","scenario":"base","value":50000000,"unit":"cents","label":"","sources":[]},
  {"metric":"lowest_projected_balance_month","period":"as-of","scenario":"base","value":202611,"unit":"yyyymm","label":"","sources":[]},
  {"metric":"projected_runway_status:runs_out","period":"as-of","scenario":"custom","value":1,"unit":"flag","label":"","sources":[]},
  {"metric":"projected_runway_month","period":"as-of","scenario":"custom","value":202708,"unit":"yyyymm","label":"","sources":[]},
  {"metric":"projected_runway_months_from_now","period":"as-of","scenario":"custom","value":10,"unit":"count","label":"","sources":[]},
  {"metric":"lowest_projected_balance","period":"as-of","scenario":"custom","value":-150000,"unit":"cents","label":"","sources":[]},
  {"metric":"lowest_projected_balance_month","period":"as-of","scenario":"custom","value":202708,"unit":"yyyymm","label":"","sources":[]},
  {"metric":"forecast_ending_cash","period":"2026-12","scenario":"custom","value":61000000,"unit":"cents","label":"","sources":[]}
]');
-- The same run without a Base line (too little history for Base, Best and Worst), the what-if still drawn.
insert into fixture
select 'custom-only', jsonb_agg(e) from jsonb_array_elements((select body from fixture where name = 'results')) e
 where e ->> 'scenario' <> 'base';
-- A run with no what-if line at all.
insert into fixture
select 'no-custom', jsonb_agg(e) from jsonb_array_elements((select body from fixture where name = 'results')) e
 where e ->> 'scenario' <> 'custom';

-- The run a save made, labelled with its version.
create function pg_temp.run(p_company text, p_version int, p_trigger text default 'custom_saved')
returns jsonb language sql as $$
  select jsonb_build_object(
    'company_id', p_company, 'trigger', p_trigger, 'status', 'succeeded', 'as_of', '2026-11-19',
    'rules_version', '2026.11.29-1', 'assumptions_version', 'L13-L14+custom.v' || p_version,
    'input_hash', repeat('a', 64), 'data_version', 'quickbooks:1,stripe:1');
$$;
-- How many rows Acme has in the three tables a save writes, to prove a refused save wrote nothing.
create function pg_temp.acme_rows()
returns text language sql as $$
  select format('versions %s, runs %s, history %s',
    (select count(*) from public.assumption_sets where company_id = 'c0000000-0000-4000-8000-00000000000a'),
    (select count(*) from public.engine_runs where company_id = 'c0000000-0000-4000-8000-00000000000a'),
    (select count(*) from public.decision_events where company_id = 'c0000000-0000-4000-8000-00000000000a'));
$$;
grant execute on function pg_temp.run(text, int, text), pg_temp.acme_rows() to service_role, authenticated, anon;

-- Everything below is the server's own key, naming the person in its x-sq-actor header.
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

-- ----- 1. All together: the owner saves version 1 --------------------------------------------------------

select lives_ok(
  $$ insert into saved select 'v1', public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 1,
       '{"revenue_growth_ppm":80000}', 'Push sales harder after the launch',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 1), (select body from fixture where name = 'results')) $$,
  'the owner saves version 1 with a reason'
);

select results_eq(
  $$ select version, revenue_growth_ppm, cost_growth_ppm, cap_first_year_ppm, cap_second_year_ppm, hires, reason, created_by
       from public.assumption_sets where id = ((select body from saved where name = 'v1') ->> 'assumption_set_id')::uuid $$,
  $$ values (1, 80000, null::integer, null::integer, null::integer, '[]'::jsonb,
             'Push sales harder after the launch'::text, 'a0000000-0000-4000-8000-000000000001'::uuid) $$,
  'the version holds the change, the reason and who saved it; inputs left out follow Base'
);

select results_eq(
  $$ select trigger, status, assumptions_version, result_count
       from public.engine_runs where id = ((select body from saved where name = 'v1') ->> 'engine_run_id')::uuid $$,
  $$ values ('custom_saved'::text, 'succeeded'::text, 'L13-L14+custom.v1'::text, 12) $$,
  'the run is saved with all its results, made by the save and labelled with version 1'
);

select results_eq(
  $$ select kind, actor_id, reason, assumption_set_id, engine_run_id, changes
       from public.decision_events where id = ((select body from saved where name = 'v1') ->> 'decision_event_id')::uuid $$,
  $$ select 'assumptions_saved'::text, 'a0000000-0000-4000-8000-000000000001'::uuid,
            'Push sales harder after the launch'::text,
            ((select body from saved where name = 'v1') ->> 'assumption_set_id')::uuid,
            ((select body from saved where name = 'v1') ->> 'engine_run_id')::uuid,
            array['revenue_growth'] $$,
  'the history entry names the person, the reason, the version, the run, and which input changed'
);

-- ----- 3. Nova's prediction is the saved run's own line, by hand ------------------------------------------

select is(
  (select prediction from public.decision_events
    where id = ((select body from saved where name = 'v1') ->> 'decision_event_id')::uuid),
  '{"as_of":"2026-11-19",
    "custom":{"runway_status":"runs_out","runway_month":202708,"runway_months_from_now":10,
              "lowest_balance_cents":-150000,"lowest_balance_month":202708},
    "base":{"runway_status":"more_than_24_months","runway_month":null,"runway_months_from_now":null,
            "lowest_balance_cents":50000000,"lowest_balance_month":202611}}'::jsonb,
  'the prediction: the what-if runs out in August 2027 (the 10th month), lowest -$1,500.00 that month; Base lasts more than 24 months, lowest $500,000.00 in November 2026'
);

select is(
  (select body -> 'prediction' from saved where name = 'v1'),
  (select prediction from public.decision_events
    where id = ((select body from saved where name = 'v1') ->> 'decision_event_id')::uuid),
  'the save answers with the prediction it stored'
);

select is(
  (select (body ->> 'version')::int from saved where name = 'v1'), 1,
  'the save answers with its version number'
);

-- ----- 1. The admin saves version 2: changes against version 1 ------------------------------------------

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000002"}';
select lives_ok(
  $$ insert into saved select 'v2', public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000002', 2,
       '{"revenue_growth_ppm":80000,"cap_first_year_ppm":150000,
         "hires":[{"people":2,"monthly_cost_cents":1200000,"start_month":"2027-03"}]}',
       'Hiring two engineers in March if the seed closes',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 2), (select body from fixture where name = 'results')) $$,
  'an admin saves version 2, with a hire line'
);

select is(
  (select changes from public.decision_events
    where id = ((select body from saved where name = 'v2') ->> 'decision_event_id')::uuid),
  array['cap_first_year', 'hires'],
  'only the inputs that changed from version 1 are named, never their values'
);

-- ----- 1. Taken or skipped versions: refused, so the server tries again -----------------------------------

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';
select is(pg_temp.acme_rows(), 'versions 2, runs 2, history 2', 'two saves: two versions, two runs, two entries');

select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 2,
       '{"cost_growth_ppm":-20000}', 'Saved on an old screen',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 2), (select body from fixture where name = 'results')) $$,
  '40001', null,
  'a version number someone just took is refused with "try again" (40001)'
);
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 5,
       '{"cost_growth_ppm":-20000}', 'Skipping ahead',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 5), (select body from fixture where name = 'results')) $$,
  '40001', null,
  'a version number that skips ahead is refused too'
);

-- ----- 1. Only the owner or an admin ---------------------------------------------------------------------

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000003', 3,
       '{"cost_growth_ppm":-20000}', 'A member tries',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3), (select body from fixture where name = 'results')) $$,
  '42501', null,
  'a member can''t save a what-if'
);

set local request.headers = '{"x-sq-actor":"b0000000-0000-4000-8000-000000000001"}';
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-000000000001', 3,
       '{"cost_growth_ppm":-20000}', 'Another company''s owner tries',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3), (select body from fixture where name = 'results')) $$,
  '42501', null,
  'another company''s owner can''t save one for Acme'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000002"}';
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '{"cost_growth_ppm":-20000}', 'Filed under the owner by the admin',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3), (select body from fixture where name = 'results')) $$,
  '42501', null,
  'the person the server acts for must be the person saving'
);
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

-- The server must name the person in its header; with no header nothing is checked against it, so it is
-- refused outright (review, 30 Nov).
set local request.headers = '{}';
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '{"cost_growth_ppm":-20000}', 'With no person named',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3), (select body from fixture where name = 'results')) $$,
  '42501', null,
  'a save with no x-sq-actor header is refused'
);
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

-- ----- 1. A run that isn't this save's -------------------------------------------------------------------

select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '{"cost_growth_ppm":-20000}', 'With a nightly run',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3, 'nightly'), (select body from fixture where name = 'results')) $$,
  '22023', null,
  'the run must be one a save made (custom_saved)'
);
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '{"cost_growth_ppm":-20000}', 'Labelled with the wrong version',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 2), (select body from fixture where name = 'results')) $$,
  '22023', null,
  'the run must be labelled with this version'
);
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '{"cost_growth_ppm":-20000}', 'Globex''s run',
       pg_temp.run('c0000000-0000-4000-8000-00000000000b', 3), (select body from fixture where name = 'results')) $$,
  '22023', null,
  'the run must be this company''s'
);

select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '{"cost_growth_ppm":-20000}', 'With a failed run',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3) || '{"status":"failed","error":"boom"}',
       '[]') $$,
  '22023', null,
  'the run must have succeeded'
);
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '[]', 'Inputs that are not an object',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3), (select body from fixture where name = 'results')) $$,
  '22023', null,
  'the inputs must be an object'
);

-- ----- 1. Not at all: a failure late in the save leaves nothing behind -----------------------------------

select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '{"cost_growth_ppm":-20000}', 'A run without the what-if line',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3), (select body from fixture where name = 'no-custom')) $$,
  '23514', null,
  'a run with no what-if line has nothing to predict from: refused'
);
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '{"hires":[{"people":0,"monthly_cost_cents":1200000,"start_month":"2027-03"}]}', 'Zero people',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3), (select body from fixture where name = 'results')) $$,
  '23514', null,
  'a hire line the engine can''t work with is refused'
);
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '{"cost_growth_ppm":-20000}', 'A result that is not allowed',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3),
       '[{"metric":"available_cash","period":"as-of","scenario":"custom","value":1,"unit":"cents","label":"","sources":[]}]') $$,
  '23514', null,
  'a what-if row on a card''s number is refused, and the version written before it goes too'
);
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '{"cost_growth_ppm":-20000}', '   ',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3), (select body from fixture where name = 'results')) $$,
  '23514', null,
  'a blank reason is refused'
);
select is(
  pg_temp.acme_rows(), 'versions 2, runs 2, history 2',
  'every refused save above wrote nothing: no version, no run, no history entry'
);

-- ----- 3. A run with no Base line: the prediction keeps the what-if, Base empty ---------------------------

select lives_ok(
  $$ insert into saved select 'v3', public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 3,
       '{}', 'Back to Base, short history',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 3), (select body from fixture where name = 'custom-only')) $$,
  'a save on a run with too little history for Base still works'
);
select is(
  (select body -> 'prediction' -> 'base' from saved where name = 'v3'), 'null'::jsonb,
  'its prediction has no Base line'
);
select is(
  (select body -> 'prediction' -> 'custom' ->> 'runway_month' from saved where name = 'v3'), '202708',
  'and keeps the what-if''s runway month'
);
select is(
  (select changes from public.decision_events
    where id = ((select body from saved where name = 'v3') ->> 'decision_event_id')::uuid),
  array['revenue_growth', 'cap_first_year', 'hires'],
  'going back to Base names every input that was set before'
);

-- ----- The audit log: each row has its entry, naming the person, with no values -------------------------

select results_eq(
  $$ select action, actor_id from public.audit_log
      where row_id in (select body ->> 'assumption_set_id' from saved where name = 'v2'
                       union all select body ->> 'decision_event_id' from saved where name = 'v2')
      order by action $$,
  $$ values ('assumption_sets.insert'::text, 'a0000000-0000-4000-8000-000000000002'::uuid),
            ('decision_events.insert'::text, 'a0000000-0000-4000-8000-000000000002'::uuid) $$,
  'the admin''s save writes an audit entry for the version and for the history entry, naming the admin'
);
select is_empty(
  $$ select id from public.audit_log
      where action in ('assumption_sets.insert', 'decision_events.insert') and details <> '{}'::jsonb $$,
  'no audit entry holds a reason, a rate or a prediction'
);

-- ----- Only the server's own key ------------------------------------------------------------------------

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 4,
       '{"cost_growth_ppm":-20000}', 'Straight from the browser',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 4), (select body from fixture where name = 'results')) $$,
  '42501', null,
  'a signed-in owner can''t call the save directly: only the server can'
);
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok(
  $$ select public.save_custom_change(
       'c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 4,
       '{"cost_growth_ppm":-20000}', 'Signed out',
       pg_temp.run('c0000000-0000-4000-8000-00000000000a', 4), (select body from fixture where name = 'results')) $$,
  '42501', null,
  'nor can someone signed out'
);
reset role;

select * from finish();
rollback;
