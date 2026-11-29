-- S8.4 · Saved engine runs: calculate once, save it, and let everything else read it.
--
--   * engine_runs    (S8.4.1): one row per run: what started it, which sync runs it read, the rules and
--                    assumptions it used, a fingerprint of its inputs, and whether it succeeded.
--   * engine_results (S8.4.2): the run's numbers, metric × period × scenario → value, the shape of the
--                    answer key (docs/data/answer-key-format.md). A keyed metric carries its row's ID after
--                    the first colon and its name in `label` (Arnav, 29 Nov 2026: "By ID, name shown").
--   * result_sources (S8.4.3): for each result, the cleaned rows behind it, so any number leads to its rows.
--
-- A saved run is never changed: updates are refused on all three tables, for every role. A run and its
-- results are written together by `save_engine_run`, in one transaction, by the server's own key only.
-- A failed run is saved too, with its reason; `latest_engine_run` returns the newest run that succeeded,
-- so a failure keeps the previous run as the one screens read (S8.4.5). Members read their own company's
-- runs; staff only with an open break-glass access (they are numbers).

create table public.engine_runs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- The real time of saving (clock_timestamp, not the transaction's start), so runs order correctly.
  created_at timestamptz not null default clock_timestamp(),
  -- What started it: a sync (first load, nightly, "Refresh now"), a saved Custom change (S10), or by hand.
  trigger text not null check (trigger in ('first_load', 'nightly', 'refresh', 'custom_saved', 'manual')),
  status text not null check (status in ('succeeded', 'failed')),
  -- The "as of" date of the data it ran on; null when it failed before reading any.
  as_of date,
  -- The sync runs it read, e.g. 'quickbooks:<sync run id>,stripe:<sync run id>'.
  data_version text not null default '' check (char_length(data_version) <= 500),
  rules_version text not null check (char_length(rules_version) between 1 and 40),
  assumptions_version text not null check (char_length(assumptions_version) between 1 and 40),
  -- SHA-256 of the inputs it read, so two runs on the same data can be told apart from two on new data.
  input_hash text check (input_hash is null or input_hash ~ '^[0-9a-f]{64}$'),
  result_count integer not null default 0 check (result_count >= 0),
  -- What went wrong, in words. Never a token, a payload or a customer's details.
  error text check (error is null or char_length(error) between 1 and 2000),
  check ((status = 'failed') = (error is not null)),
  check (status = 'failed' or (as_of is not null and input_hash is not null)),
  check (status = 'succeeded' or result_count = 0),
  unique (id, company_id)
);
comment on table public.engine_runs is
  'One row per engine run (S8.4.1). Never changed; the newest succeeded run is the one screens read.';
create index engine_runs_latest on public.engine_runs (company_id, created_at desc, id desc)
  where status = 'succeeded';

create table public.engine_results (
  run_id uuid not null,
  company_id uuid not null,
  metric text not null check (char_length(metric) between 1 and 300),
  period text not null check (period = 'as-of' or period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  scenario text not null default '' check (scenario in ('', 'base', 'best', 'worst')),
  value bigint,
  unit text not null
    check (unit in ('cents', 'bp', 'ppm', 'count', 'flag', 'months_x100', 'yyyymm', 'unavailable')),
  -- The name a screen shows for a keyed metric; empty otherwise.
  label text not null default '' check (char_length(label) <= 300),
  primary key (run_id, metric, period, scenario),
  foreign key (run_id, company_id) references public.engine_runs (id, company_id) on delete cascade,
  check ((value is null) = (unit = 'unavailable'))
);
comment on table public.engine_results is
  'A run''s numbers, metric × period × scenario (S8.4.2). Never changed. Same shape as the answer key.';
create index engine_results_company on public.engine_results (company_id);

create table public.result_sources (
  run_id uuid not null,
  company_id uuid not null,
  metric text not null,
  period text not null,
  scenario text not null default '',
  -- The cleaned rows' IDs (`qb:line:…`, `stripe:il:…`) behind the result.
  source_ids text[] not null check (cardinality(source_ids) between 1 and 200000),
  primary key (run_id, metric, period, scenario),
  foreign key (run_id, metric, period, scenario)
    references public.engine_results (run_id, metric, period, scenario) on delete cascade,
  foreign key (run_id, company_id) references public.engine_runs (id, company_id) on delete cascade
);
comment on table public.result_sources is
  'For each result, the cleaned rows behind it (S8.4.3), so any number leads to its rows. Never changed.';
create index result_sources_company on public.result_sources (company_id);

-- ----- Never changed ----------------------------------------------------------------------------------

create function private.engine_rows_no_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% is never changed: save a new engine run instead', tg_table_name;
end;
$$;
revoke all on function private.engine_rows_no_update() from public;

create trigger engine_runs_no_update before update on public.engine_runs
  for each row execute function private.engine_rows_no_update();
create trigger engine_results_no_update before update on public.engine_results
  for each row execute function private.engine_rows_no_update();
create trigger result_sources_no_update before update on public.result_sources
  for each row execute function private.engine_rows_no_update();

-- ----- Who reads and writes ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['engine_runs', 'engine_results', 'result_sources'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    -- The server's own key adds runs and reads them; nobody changes or deletes one (a company's removal
    -- takes its runs with it, through the foreign keys).
    execute format('grant select, insert on public.%I to service_role', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (private.can_read_company_data(company_id))',
      t || '_select', t
    );
  end loop;
end;
$$;

-- ----- Saving a run, all or nothing -------------------------------------------------------------------

-- p_run: { company_id, trigger, status, as_of, data_version, rules_version, assumptions_version,
--          input_hash, error }.
-- p_results: [{ metric, period, scenario, value, unit, label, sources: [ids] }] (empty for a failed run).
-- Returns the new run's ID.
create function public.save_engine_run(p_run jsonb, p_results jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_run_id uuid := gen_random_uuid();
  v_company uuid := (p_run ->> 'company_id')::uuid;
  v_count integer := coalesce(jsonb_array_length(p_results), 0);
begin
  if jsonb_typeof(p_results) is distinct from 'array' then
    raise exception 'save_engine_run: p_results must be an array';
  end if;

  insert into public.engine_runs (
    id, company_id, trigger, status, as_of, data_version, rules_version, assumptions_version,
    input_hash, result_count, error
  ) values (
    v_run_id, v_company, p_run ->> 'trigger', p_run ->> 'status', (p_run ->> 'as_of')::date,
    coalesce(p_run ->> 'data_version', ''), p_run ->> 'rules_version', p_run ->> 'assumptions_version',
    p_run ->> 'input_hash', v_count, p_run ->> 'error'
  );

  insert into public.engine_results (run_id, company_id, metric, period, scenario, value, unit, label)
  select v_run_id, v_company, r.metric, r.period, coalesce(r.scenario, ''), r.value, r.unit, coalesce(r.label, '')
    from jsonb_to_recordset(p_results)
      as r (metric text, period text, scenario text, value bigint, unit text, label text);

  insert into public.result_sources (run_id, company_id, metric, period, scenario, source_ids)
  select v_run_id, v_company, e ->> 'metric', e ->> 'period', coalesce(e ->> 'scenario', ''),
         array(select jsonb_array_elements_text(e -> 'sources'))
    from jsonb_array_elements(p_results) as e
   where jsonb_typeof(e -> 'sources') = 'array' and jsonb_array_length(e -> 'sources') > 0;

  return v_run_id;
end;
$$;
comment on function public.save_engine_run(jsonb, jsonb) is
  'Saves one engine run with its results and their sources, in one transaction (S8.4). Server key only.';
revoke all on function public.save_engine_run(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_engine_run(jsonb, jsonb) to service_role;

-- ----- The run screens read ---------------------------------------------------------------------------

-- The newest run that succeeded. A failed run never replaces it (S8.4.5). Runs with the caller's rights,
-- so a signed-in person only ever finds their own company's run.
create function public.latest_engine_run(p_company_id uuid)
returns setof public.engine_runs
language sql
stable
set search_path = ''
as $$
  select *
    from public.engine_runs
   where company_id = p_company_id and status = 'succeeded'
   order by created_at desc, id desc
   limit 1;
$$;
comment on function public.latest_engine_run(uuid) is
  'The newest succeeded engine run of a company; a failed run keeps the previous one (S8.4.5).';
revoke all on function public.latest_engine_run(uuid) from public, anon;
grant execute on function public.latest_engine_run(uuid) to authenticated, service_role;
