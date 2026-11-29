-- S8.4 · Supabase's performance advisor after `engine_runs` (29 Nov 2026): the links from a result and from
-- its sources to their run, (run_id, company_id), had no index covering both columns. The company-only
-- indexes they replace were never used: every read goes through a run.
drop index public.engine_results_company;
drop index public.result_sources_company;
create index engine_results_run_company on public.engine_results (run_id, company_id);
create index result_sources_run_company on public.result_sources (run_id, company_id);
