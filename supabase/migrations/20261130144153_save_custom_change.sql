-- S10.2.2, S10.6.3 · Save a what-if with a reason (S10 chunk D, 30 Nov 2026). The design:
-- docs/engine/assumptions.md, "Saving with a reason".
--
-- `save_custom_change` writes, in one transaction, all or nothing:
--   1. the next numbered version of the company's what-if choices (`assumption_sets`);
--   2. the run the save made (`save_engine_run`, trigger `custom_saved`): the full engine on today's data,
--      with the what-if's line under `custom`;
--   3. the history entry (`decision_events`, kind `assumptions_saved`) with the reason, the names of the
--      inputs that changed since the version before, and Nova's prediction.
--
-- Nova's prediction is read from the run the save made, by the database, never sent by the server: so it
-- is always that run's own answer. It holds the as-of date and, for the what-if line and for Base, the
-- projected runway (its status, its month, months from now) and the lowest balance with its month. It is
-- never changed afterwards: later runs redraw the line on new numbers, the prediction stays as it was.
--
-- Only the server's own key calls it, and it must name the person in its x-sq-actor header; the person must be the
-- company's owner or an admin (Arnav, 30 Nov 2026: "Owner and admins"). Two saves of one company wait for
-- each other; the one that finds its version number taken is refused with code 40001 ("try again"), and
-- the server tries once more with the next number.

-- ----- Nova's prediction, from a saved run ----------------------------------------------------------------

-- One forecast line of a run (`base`, `custom` …): its projected runway and lowest balance, or null when
-- the run has no such line. Months are `yyyymm` numbers, as the run saves them; null where there is none
-- (money that lasts beyond 24 months has no runway month).
create function private.run_line_prediction(p_run_id uuid, p_scenario text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with line as (
    select r.metric, r.value
      from public.engine_results r
     where r.run_id = p_run_id and r.scenario = p_scenario and r.period = 'as-of'
  )
  select jsonb_build_object(
           'runway_status', substr(s.metric, char_length('projected_runway_status:') + 1),
           'runway_month', (select value from line where metric = 'projected_runway_month'),
           'runway_months_from_now', (select value from line where metric = 'projected_runway_months_from_now'),
           'lowest_balance_cents', (select value from line where metric = 'lowest_projected_balance'),
           'lowest_balance_month', (select value from line where metric = 'lowest_projected_balance_month')
         )
    from line s
   where s.metric like 'projected\_runway\_status:%' and s.value = 1
   order by s.metric
   limit 1;
$$;
revoke all on function private.run_line_prediction(uuid, text) from public;
grant execute on function private.run_line_prediction(uuid, text) to service_role;

-- ----- Saving, all or nothing ----------------------------------------------------------------------------

-- p_inputs: { revenue_growth_ppm, cost_growth_ppm, cap_first_year_ppm, cap_second_year_ppm, hires }; a
--           missing or null input follows Base (the standard caps, no hires).
-- p_run, p_results: as for save_engine_run; the run must be a succeeded `custom_saved` run of the company,
--           labelled with this version (`…+custom.v<p_version>`), and carry the what-if's line.
-- Returns { version, assumption_set_id, engine_run_id, decision_event_id, changes, prediction }.
create function public.save_custom_change(
  p_company_id uuid,
  p_actor_id uuid,
  p_version integer,
  p_inputs jsonb,
  p_reason text,
  p_run jsonb,
  p_results jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_last integer;
  v_previous public.assumption_sets;
  v_set public.assumption_sets;
  v_run_id uuid;
  v_custom jsonb;
  v_changes text[];
  v_prediction jsonb;
  v_event_id uuid;
begin
  if p_company_id is null or p_actor_id is null or p_version is null then
    raise exception 'save_custom_change: the company, the person and the version are required'
      using errcode = '22023';
  end if;
  if jsonb_typeof(p_inputs) is distinct from 'object' then
    raise exception 'save_custom_change: p_inputs must be an object' using errcode = '22023';
  end if;
  -- The person first: nothing is written, not even a run, for someone who may not save. The server must
  -- name the person in its x-sq-actor header (so the audit entries name them too), and it must be them.
  if private.request_header('x-sq-actor') is null then
    raise exception 'the server must name the person it saves for (x-sq-actor)' using errcode = '42501';
  end if;
  if not private.acting_person_is(p_actor_id) then
    raise exception 'the server acts for someone else than the person who saved this' using errcode = '42501';
  end if;
  if not private.person_has_role(p_actor_id, p_company_id, 'admin') then
    raise exception 'only the company''s owner or an admin can save a what-if' using errcode = '42501';
  end if;
  -- The run belongs to this save: this company, made by a save, succeeded, labelled with this version.
  if (p_run ->> 'company_id') is distinct from p_company_id::text
     or (p_run ->> 'trigger') is distinct from 'custom_saved'
     or (p_run ->> 'status') is distinct from 'succeeded'
     or right(coalesce(p_run ->> 'assumptions_version', ''), char_length('+custom.v' || p_version))
          is distinct from '+custom.v' || p_version then
    raise exception 'save_custom_change: the run must be this company''s succeeded custom_saved run for version %',
      p_version using errcode = '22023';
  end if;

  -- Saves of one company wait for each other here, so the version check below is never raced.
  perform pg_advisory_xact_lock(hashtextextended('save_custom_change:' || p_company_id::text, 0));
  select max(s.version) into v_last from public.assumption_sets s where s.company_id = p_company_id;
  if p_version <> coalesce(v_last, 0) + 1 then
    raise exception 'someone just saved a change: version % is taken', p_version using errcode = '40001';
  end if;
  select * into v_previous
    from public.assumption_sets s
   where s.company_id = p_company_id and s.version = v_last;

  insert into public.assumption_sets (
    company_id, version, revenue_growth_ppm, cost_growth_ppm, cap_first_year_ppm, cap_second_year_ppm,
    hires, reason, created_by
  ) values (
    p_company_id, p_version, (p_inputs ->> 'revenue_growth_ppm')::integer,
    (p_inputs ->> 'cost_growth_ppm')::integer, (p_inputs ->> 'cap_first_year_ppm')::integer,
    (p_inputs ->> 'cap_second_year_ppm')::integer,
    coalesce(nullif(p_inputs -> 'hires', 'null'::jsonb), '[]'::jsonb), p_reason, p_actor_id
  )
  returning * into v_set;

  v_run_id := public.save_engine_run(p_run, p_results);

  v_custom := private.run_line_prediction(v_run_id, 'custom');
  if v_custom is null then
    raise exception 'save_custom_change: the run has no what-if line to predict from' using errcode = '23514';
  end if;
  v_prediction := jsonb_build_object(
    'as_of', p_run ->> 'as_of',
    'custom', v_custom,
    'base', private.run_line_prediction(v_run_id, 'base')
  );

  -- The names of the inputs that changed from the version before (or from the defaults, for version 1).
  v_changes := array_remove(array[
    case when v_set.revenue_growth_ppm is distinct from v_previous.revenue_growth_ppm then 'revenue_growth' end,
    case when v_set.cost_growth_ppm is distinct from v_previous.cost_growth_ppm then 'cost_growth' end,
    case when v_set.cap_first_year_ppm is distinct from v_previous.cap_first_year_ppm then 'cap_first_year' end,
    case when v_set.cap_second_year_ppm is distinct from v_previous.cap_second_year_ppm then 'cap_second_year' end,
    case when v_set.hires is distinct from coalesce(v_previous.hires, '[]'::jsonb) then 'hires' end
  ], null);

  insert into public.decision_events (
    company_id, kind, actor_id, reason, assumption_set_id, engine_run_id, changes, prediction
  ) values (
    p_company_id, 'assumptions_saved', p_actor_id, p_reason, v_set.id, v_run_id, v_changes, v_prediction
  )
  returning id into v_event_id;

  return jsonb_build_object(
    'version', v_set.version,
    'assumption_set_id', v_set.id,
    'engine_run_id', v_run_id,
    'decision_event_id', v_event_id,
    'changes', to_jsonb(v_changes),
    'prediction', v_prediction
  );
end;
$$;
comment on function public.save_custom_change(uuid, uuid, integer, jsonb, text, jsonb, jsonb) is
  'Saves a what-if with its reason: the version, the run and the history entry with Nova''s prediction, all or nothing (S10.2.2, S10.6.3). Server key only.';
revoke all on function public.save_custom_change(uuid, uuid, integer, jsonb, text, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_custom_change(uuid, uuid, integer, jsonb, text, jsonb, jsonb)
  to service_role;
