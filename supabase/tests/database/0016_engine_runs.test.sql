-- S8.4 · Saved engine runs: a run and its results are saved together, never changed or deleted (unless
-- their company is removed); a failed run keeps
-- the previous one as the latest; members read only their own company's runs; nobody signed in writes.
-- (0011 also sweeps these tables: no company reaches another's rows.)
begin;
select plan(18);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test'),
  ('50000000-0000-4000-8000-000000000001', 'admin@staff.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

insert into public.staff (user_id, role) values ('50000000-0000-4000-8000-000000000001', 'admin');

-- The saves below run as the server's own key, the only role that may call save_engine_run.
create temporary table saved (name text primary key, run_id uuid) on commit drop;
grant all on saved to service_role, authenticated;

set local role service_role;

insert into saved values ('acme-1', public.save_engine_run(
  '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"nightly","status":"succeeded",
    "as_of":"2026-11-19","data_version":"quickbooks:1,stripe:2","rules_version":"2026.11.20-1",
    "assumptions_version":"L13-L14","input_hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}',
  '[{"metric":"available_cash","period":"as-of","scenario":"","value":73646149,"unit":"cents","label":"",
     "sources":["qb:line:1","qb:line:2"]},
    {"metric":"expense_by_vendor:qb:vendor:56","period":"2026-10","scenario":"","value":12000,"unit":"cents",
     "label":"Deskloft Coworking","sources":["qb:line:3"]},
    {"metric":"projected_runway_month","period":"as-of","scenario":"best","value":null,"unit":"unavailable",
     "label":"","sources":[]}]'
));

-- A later run that failed: saved with its reason, no results.
insert into saved values ('acme-failed', public.save_engine_run(
  '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"nightly","status":"failed",
    "rules_version":"2026.11.20-1","assumptions_version":"L13-L14","error":"QuickBooks rows could not be read"}',
  '[]'
));

insert into saved values ('globex-1', public.save_engine_run(
  '{"company_id":"c0000000-0000-4000-8000-00000000000b","trigger":"first_load","status":"succeeded",
    "as_of":"2026-11-19","rules_version":"2026.11.20-1","assumptions_version":"L13-L14",
    "input_hash":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}',
  '[{"metric":"available_cash","period":"as-of","scenario":"","value":100,"unit":"cents","label":"",
     "sources":["qb:line:9"]}]'
));

-- ----- Saved together -----------------------------------------------------------------------------------

select results_eq(
  $$ select status, result_count, trigger from public.engine_runs where id = (select run_id from saved where name = 'acme-1') $$,
  $$ values ('succeeded'::text, 3, 'nightly'::text) $$,
  'a run is saved with its results counted'
);

select results_eq(
  $$ select metric, value, unit, label from public.engine_results
      where run_id = (select run_id from saved where name = 'acme-1') order by metric $$,
  $$ values ('available_cash'::text, 73646149::bigint, 'cents'::text, ''::text),
            ('expense_by_vendor:qb:vendor:56', 12000, 'cents', 'Deskloft Coworking'),
            ('projected_runway_month', null, 'unavailable', '') $$,
  'its results are saved row for row, keyed rows filed by ID with the name as the label'
);

select results_eq(
  $$ select metric, source_ids from public.result_sources
      where run_id = (select run_id from saved where name = 'acme-1') order by metric $$,
  $$ values ('available_cash'::text, array['qb:line:1', 'qb:line:2']),
            ('expense_by_vendor:qb:vendor:56', array['qb:line:3']) $$,
  'each result with source rows leads to them; a result with none has no sources row'
);

select results_eq(
  $$ select status, result_count, error from public.engine_runs where id = (select run_id from saved where name = 'acme-failed') $$,
  $$ values ('failed'::text, 0, 'QuickBooks rows could not be read'::text) $$,
  'a failed run is saved with its reason'
);

select throws_ok(
  $$ select public.save_engine_run(
       '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"manual","status":"succeeded",
         "as_of":"2026-11-19","rules_version":"2026.11.20-1","assumptions_version":"L13-L14",
         "input_hash":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}',
       '[{"metric":"available_cash","period":"as-of","scenario":"","value":1,"unit":"cents","label":"","sources":[]},
         {"metric":"mrr","period":"2026-10","scenario":"","value":null,"unit":"cents","label":"","sources":[]}]') $$,
  '23514', null,
  'a bad result (a missing value not marked unavailable) stops the whole save'
);

-- save_engine_run writes the run row before its results; one call is one statement, so the run row
-- written before the bad result is undone with it. (The client makes exactly one call per run:
-- packages/jobs/src/engine/deps.test.ts.)
select is(
  (select count(*)::int from public.engine_runs where trigger = 'manual'),
  0,
  '... including the run row written before the bad result: no half-saved run can become the latest'
);

-- ----- The latest run --------------------------------------------------------------------------------------

select is(
  (select id from public.latest_engine_run('c0000000-0000-4000-8000-00000000000a')),
  (select run_id from saved where name = 'acme-1'),
  'a failed run keeps the previous run as the latest (S8.4.5)'
);

-- ----- Never changed (tried as the database owner, who passes every grant and policy) ----------------------

reset role;

select throws_ok(
  $$ update public.engine_runs set status = 'failed', error = 'x' where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  'P0001', null,
  'a saved run can''t be changed, even by the database owner'
);

select throws_ok(
  $$ update public.engine_results set value = 1 where metric = 'available_cash' $$,
  'P0001', null,
  'nor a saved result'
);

select throws_ok(
  $$ update public.result_sources set source_ids = array['qb:line:999'] $$,
  'P0001', null,
  'a result''s sources can''t be changed either'
);

select throws_ok(
  $$ delete from public.engine_runs where id = (select run_id from saved where name = 'acme-1') $$,
  'P0001', null,
  'a saved run can''t be deleted either, even by the database owner'
);

select throws_ok(
  $$ insert into public.engine_results (run_id, company_id, metric, period, scenario, value, unit)
     values ((select run_id from saved where name = 'acme-1'), 'c0000000-0000-4000-8000-00000000000b',
             'mrr', '2026-10', '', 1, 'cents') $$,
  '23503', null,
  'a result can only belong to its own run''s company'
);

-- ----- Who reads, who writes -----------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select company_id from public.engine_runs group by company_id $$,
  $$ values ('c0000000-0000-4000-8000-00000000000a'::uuid) $$,
  'a member sees only their own company''s runs'
);

select is(
  (select count(*)::int from public.latest_engine_run('c0000000-0000-4000-8000-00000000000b')),
  0,
  'and can''t find another company''s latest run'
);

select throws_ok(
  $$ select public.save_engine_run('{}', '[]') $$,
  '42501', null,
  'nobody signed in can save a run'
);

select throws_ok(
  $$ insert into public.engine_runs (company_id, trigger, status, rules_version, assumptions_version, error)
     values ('c0000000-0000-4000-8000-00000000000a', 'manual', 'failed', 'x', 'x', 'x') $$,
  '42501', null,
  'nor write a run row directly'
);

set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  (select count(*)::int from public.engine_results),
  0,
  'staff see no numbers without an open break-glass access'
);

reset role;

-- Removing a company takes its runs with it (the delete comes through the foreign keys).
delete from public.companies where id = 'c0000000-0000-4000-8000-00000000000b';
select is(
  (select count(*)::int from public.engine_runs where company_id = 'c0000000-0000-4000-8000-00000000000b'),
  0,
  'removing a company removes its saved runs, results and sources (as the database owner)'
);

select * from finish();
rollback;
