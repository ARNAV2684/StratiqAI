-- S8.6, S8.7 · Two small additions to the saved engine runs (S8 chunk E, 30 Nov 2026).
--
-- 1. A run started by a change Stripe or QuickBooks sent during the day has its own trigger, `webhook`,
--    so it can be told apart from the nightly sync and "Refresh now" (Arnav, 30 Nov 2026: "Its own
--    label"). The list matches `ENGINE_RUN_TRIGGERS` in packages/jobs/src/engine/run.ts.
-- 2. `engine_result_sources_page`: one page of the cleaned rows behind a result, for the drill-down
--    (S8.7.2; Arnav, 30 Nov 2026: "One page at a time"). It runs with the caller's rights, so the
--    policies on `result_sources` decide what it sees: a member only ever pages through their own
--    company's runs (S8.7.3), and the company is named as well, to be sure.

alter table public.engine_runs drop constraint engine_runs_trigger_check;
alter table public.engine_runs add constraint engine_runs_trigger_check
  check (trigger in ('first_load', 'nightly', 'refresh', 'webhook', 'custom_saved', 'manual'));

-- One page of a result's source rows, and how many there are in all. Pages hold 1 to 1,000 IDs; the
-- offset counts from 0. No row when the result has no sources, or isn't one the caller may read.
create function public.engine_result_sources_page(
  p_company_id uuid,
  p_run_id uuid,
  p_metric text,
  p_period text,
  p_scenario text,
  p_offset integer,
  p_limit integer
)
returns table (total integer, source_ids text[])
language sql
stable
security invoker
set search_path = ''
as $$
  select cardinality(s.source_ids),
         s.source_ids[greatest(p_offset, 0) + 1 : greatest(p_offset, 0) + least(greatest(p_limit, 1), 1000)]
    from public.result_sources s
   where s.company_id = p_company_id
     and s.run_id = p_run_id
     and s.metric = p_metric
     and s.period = p_period
     and s.scenario = coalesce(p_scenario, '');
$$;
comment on function public.engine_result_sources_page(uuid, uuid, text, text, text, integer, integer) is
  'One page of the cleaned rows behind a saved result (S8.7.2). The caller''s rights: their company only.';
revoke all on function public.engine_result_sources_page(uuid, uuid, text, text, text, integer, integer)
  from public, anon;
grant execute on function public.engine_result_sources_page(uuid, uuid, text, text, text, integer, integer)
  to authenticated, service_role;
