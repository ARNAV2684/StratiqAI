-- S8.7.3 · The engine's read API, scoped by company: every read it makes (the latest run, results, one
-- page of a result's sources) only ever finds the signed-in member's own company (Arnav, 30 Nov 2026:
-- "Answer key, Northstar, database"). Also the new `webhook` trigger (Arnav, 30 Nov: "Its own label").
-- The cleaned rows a drill-down opens are swept by 0011 (no company reaches another's rows).
begin;
select plan(14);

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

create temporary table saved (name text primary key, run_id uuid) on commit drop;
grant all on saved to service_role, authenticated;

set local role service_role;

-- A run started by a change Stripe or QuickBooks sent, with a number behind five ledger lines.
insert into saved values ('acme', public.save_engine_run(
  '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"webhook","status":"succeeded",
    "as_of":"2026-11-19","rules_version":"2026.11.29-1","assumptions_version":"L13-L14",
    "input_hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}',
  '[{"metric":"gross_burn","period":"2026-10","scenario":"","value":500,"unit":"cents","label":"",
     "sources":["qb:line:1","qb:line:2","qb:line:3","qb:line:4","qb:line:5"]},
    {"metric":"net_income","period":"2026-10","scenario":"","value":-500,"unit":"cents","label":"",
     "sources":[]}]'
));

insert into saved values ('globex', public.save_engine_run(
  '{"company_id":"c0000000-0000-4000-8000-00000000000b","trigger":"nightly","status":"succeeded",
    "as_of":"2026-11-19","rules_version":"2026.11.29-1","assumptions_version":"L13-L14",
    "input_hash":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}',
  '[{"metric":"gross_burn","period":"2026-10","scenario":"","value":900,"unit":"cents","label":"",
     "sources":["qb:line:91","qb:line:92"]}]'
));

-- ----- The new trigger --------------------------------------------------------------------------------

select is(
  (select trigger from public.engine_runs where id = (select run_id from saved where name = 'acme')),
  'webhook',
  'a run started by a change Stripe or QuickBooks sent is saved with its own trigger'
);

select throws_ok(
  $$ select public.save_engine_run(
       '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"dinner","status":"failed",
         "rules_version":"x","assumptions_version":"x","error":"x"}', '[]') $$,
  '23514', null,
  'a trigger not on the list is refused'
);

-- ----- A member reads their own company --------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select total, source_ids from public.engine_result_sources_page(
       'c0000000-0000-4000-8000-00000000000a', (select run_id from saved where name = 'acme'),
       'gross_burn', '2026-10', '', 2, 2) $$,
  $$ values (5, array['qb:line:3', 'qb:line:4']) $$,
  'one page of a result''s sources, and how many there are in all'
);

select results_eq(
  $$ select source_ids from public.engine_result_sources_page(
       'c0000000-0000-4000-8000-00000000000a', (select run_id from saved where name = 'acme'),
       'gross_burn', '2026-10', '', 4, 50) $$,
  $$ values (array['qb:line:5']) $$,
  'the last page holds what is left'
);

select results_eq(
  $$ select cardinality(source_ids) from public.engine_result_sources_page(
       'c0000000-0000-4000-8000-00000000000a', (select run_id from saved where name = 'acme'),
       'gross_burn', '2026-10', '', -3, 0) $$,
  $$ values (1) $$,
  'a page starts at 0 at the earliest and holds at least one ID'
);

select is(
  (select count(*)::int from public.engine_result_sources_page(
     'c0000000-0000-4000-8000-00000000000a', (select run_id from saved where name = 'acme'),
     'net_income', '2026-10', '', 0, 50)),
  0,
  'a number worked out from others has no page of sources (its parents lead on)'
);

select is(
  (select id from public.latest_engine_run('c0000000-0000-4000-8000-00000000000a')),
  (select run_id from saved where name = 'acme'),
  'the latest run of their own company'
);

-- ----- … and never another's ---------------------------------------------------------------------------

select is(
  (select count(*)::int from public.engine_result_sources_page(
     'c0000000-0000-4000-8000-00000000000b', (select run_id from saved where name = 'globex'),
     'gross_burn', '2026-10', '', 0, 50)),
  0,
  'no page of another company''s sources, even with its run and its company named'
);

select is(
  (select count(*)::int from public.engine_result_sources_page(
     'c0000000-0000-4000-8000-00000000000a', (select run_id from saved where name = 'globex'),
     'gross_burn', '2026-10', '', 0, 50)),
  0,
  '... nor by naming their own company beside another''s run'
);

select is(
  (select count(*)::int from public.engine_results where run_id = (select run_id from saved where name = 'globex')),
  0,
  'no result of another company''s run, asked for by its ID'
);

select is(
  (select count(*)::int from public.latest_engine_run('c0000000-0000-4000-8000-00000000000b')),
  0,
  'no latest run of another company'
);

-- The other company's owner, for the mirror image.
set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select total from public.engine_result_sources_page(
       'c0000000-0000-4000-8000-00000000000b', (select run_id from saved where name = 'globex'),
       'gross_burn', '2026-10', '', 0, 50) $$,
  $$ values (2) $$,
  'the other company''s owner pages through their own sources'
);

-- Staff see no numbers without an open break-glass access.
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  (select count(*)::int from public.engine_result_sources_page(
     'c0000000-0000-4000-8000-00000000000a', (select run_id from saved where name = 'acme'),
     'gross_burn', '2026-10', '', 0, 50)),
  0,
  'staff page through nothing without an open break-glass access'
);

reset role;
set local role anon;

select throws_ok(
  $$ select * from public.engine_result_sources_page(
       'c0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-000000000000', 'x', 'as-of', '', 0, 1) $$,
  '42501', null,
  'nobody signed out can call it'
);

select * from finish();
rollback;
