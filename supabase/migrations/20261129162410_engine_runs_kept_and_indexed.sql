-- S8.4 · Two fixes to `engine_runs` (29 Nov 2026), after Supabase's advisors and chunk C's code review.
--
-- 1. Never deleted either. A saved run was safe from changes but not from a direct delete by the
--    database owner. Now a delete is refused too, unless it comes from a company being removed: that
--    delete arrives through the foreign keys' cascade, inside another trigger (pg_trigger_depth() > 1).
-- 2. The links from a result and from its sources to their run, (run_id, company_id), had no index
--    covering both columns (the performance advisor). The company-only indexes they replace were never
--    used: every read goes through a run.

create function private.engine_rows_no_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_trigger_depth() > 1 then
    return old; -- a company being removed takes its runs with it
  end if;
  raise exception '% is never deleted: a saved run is kept', tg_table_name;
end;
$$;
revoke all on function private.engine_rows_no_delete() from public;

create trigger engine_runs_no_delete before delete on public.engine_runs
  for each row execute function private.engine_rows_no_delete();
create trigger engine_results_no_delete before delete on public.engine_results
  for each row execute function private.engine_rows_no_delete();
create trigger result_sources_no_delete before delete on public.result_sources
  for each row execute function private.engine_rows_no_delete();

drop index public.engine_results_company;
drop index public.result_sources_company;
create index engine_results_run_company on public.engine_results (run_id, company_id);
create index result_sources_run_company on public.result_sources (run_id, company_id);
