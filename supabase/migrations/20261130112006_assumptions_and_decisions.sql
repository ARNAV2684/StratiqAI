-- S10.1.1, S10.1.2, S10.1.4 · The store for what-ifs and decisions (S10 chunk B, 30 Nov 2026).
-- The design: docs/engine/assumptions.md.
--
--   * assumption_sets (S10.1.1): each saved version of a company's what-if choices, numbered 1, 2, 3 … per
--     company. An empty growth or cap is a default ("follow Base", the standard cap); a filled one is the
--     founder's change. Every version carries its reason and who saved it.
--   * decision_events (S10.1.2): the company's decisions history: a saved what-if, a dismissed action item
--     (S13 writes these later), a confirmed bank account. Each kind fills its own columns.
--   * engine_results.scenario takes `custom`, for the forecast's own results only, so a saved what-if line
--     can never land on a card (assumptions.md, "How Custom stays chart-only"; loose end 1).
--   * Every new row writes an audit entry (S10.1.4) through the accounts tables' row trigger: who, what,
--     which row, when, from where; never a reason, a rate or an amount.
--
-- Neither table is ever changed or deleted (only a company's removal takes its rows). Members of the
-- company read both; staff only with an open break-glass access. Only the server's own key writes, and the
-- database checks that the person named as saving or confirming is the company's owner or an admin
-- (Arnav, 30 Nov 2026: "Owner and admins"). The tighter input limits (rates, caps, hire lines, the reason's
-- length) are the server's (S10.1.3, chunk C): they are proposals until Arnav settles them in Wave 3.

-- ----- Hire lines: the shape the engine can work with (rules.md section 19) ------------------------------

-- A list of hire lines, each exactly { people, monthly_cost_cents, start_month }: whole people (1 or more),
-- a whole-cent monthly cost (0 or more) and a `YYYY-MM` start month. The engine refuses anything else.
create function private.hire_lines_are_valid(p_hires jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  -- CASE, not AND/OR: Postgres may evaluate AND/OR in any order, and a key read on a non-object or a cast
  -- of a non-number would raise instead of answering false.
  select case
    when jsonb_typeof(p_hires) is distinct from 'array' then false
    else not exists (
      select 1
        from jsonb_array_elements(p_hires) as h (line)
       where case
         when jsonb_typeof(h.line) <> 'object' then true
         when (select array_agg(k order by k) from jsonb_object_keys(h.line) as k)
                is distinct from array['monthly_cost_cents', 'people', 'start_month'] then true
         when jsonb_typeof(h.line -> 'people') <> 'number'
           or jsonb_typeof(h.line -> 'monthly_cost_cents') <> 'number'
           or jsonb_typeof(h.line -> 'start_month') <> 'string' then true
         when (h.line ->> 'people')::numeric < 1
           or (h.line ->> 'people')::numeric <> trunc((h.line ->> 'people')::numeric) then true
         when (h.line ->> 'monthly_cost_cents')::numeric < 0
           or (h.line ->> 'monthly_cost_cents')::numeric
                <> trunc((h.line ->> 'monthly_cost_cents')::numeric) then true
         else (h.line ->> 'start_month') !~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
       end
    )
  end;
$$;
revoke all on function private.hire_lines_are_valid(jsonb) from public;
-- A check constraint runs its function with the writer's rights: the server's own key.
grant execute on function private.hire_lines_are_valid(jsonb) to service_role;

-- ----- assumption_sets: each version of a company's what-if choices (S10.1.1) ------------------------------

create table public.assumption_sets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- 1, 2, 3 … per company, one above the last (checked on insert, below).
  version integer not null check (version >= 1),
  -- When it was saved and took effect: every run started after it uses it.
  effective_at timestamptz not null default clock_timestamp(),
  -- Monthly growth in ppm (8% a month is 80,000). Empty = follow Base's rate.
  revenue_growth_ppm integer check (revenue_growth_ppm is null or revenue_growth_ppm > -1000000),
  cost_growth_ppm integer check (cost_growth_ppm is null or cost_growth_ppm > -1000000),
  -- The largest monthly growth used in forecast months 1–12 and 13–24, both ways. Empty = the standard
  -- 20% and 10%.
  cap_first_year_ppm integer check (cap_first_year_ppm is null or cap_first_year_ppm >= 0),
  cap_second_year_ppm integer check (cap_second_year_ppm is null or cap_second_year_ppm >= 0),
  -- The hire lines; an empty list = none.
  hires jsonb not null default '[]'::jsonb check (private.hire_lines_are_valid(hires)),
  -- Why, in the founder's words. Required.
  reason text not null check (char_length(btrim(reason)) between 1 and 2000),
  -- Who saved it: their login. No foreign key, so a teammate who leaves still shows as one.
  created_by uuid not null,
  unique (company_id, version),
  unique (id, company_id)
);
comment on table public.assumption_sets is
  'Each saved version of a company''s what-if choices (S10.1.1). Never changed; the latest is the one in use.';

-- ----- decision_events: the company's decisions history (S10.1.2) ------------------------------------------

create table public.decision_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  occurred_at timestamptz not null default clock_timestamp(),
  kind text not null check (kind in ('assumptions_saved', 'item_dismissed', 'bank_account_confirmed')),
  -- Who did it: their login. Every kind today is a person's act; empty is kept for the system.
  actor_id uuid,
  -- Why, in their words.
  reason text check (reason is null or char_length(btrim(reason)) between 1 and 2000),
  -- assumptions_saved: the version it made and the run made at the save.
  assumption_set_id uuid,
  engine_run_id uuid,
  -- item_dismissed: the action item (S13); bank_account_confirmed: the QuickBooks account.
  subject_id text check (subject_id is null or char_length(subject_id) between 1 and 300),
  -- assumptions_saved: the names of the inputs that changed from the version before. Never their values.
  changes text[] check (
    changes is null
    or changes <@ array['revenue_growth', 'cost_growth', 'cap_first_year', 'cap_second_year', 'hires']
  ),
  -- assumptions_saved: Nova's prediction on the save day (its shape is chunk D's). Frozen.
  prediction jsonb check (prediction is null or jsonb_typeof(prediction) = 'object'),
  -- bank_account_confirmed: the founder's answer to "Is this a bank account?".
  answer boolean,
  foreign key (assumption_set_id, company_id)
    references public.assumption_sets (id, company_id) on delete cascade,
  foreign key (engine_run_id, company_id) references public.engine_runs (id, company_id) on delete cascade,
  -- Each kind fills its own columns and leaves the others empty.
  constraint decision_events_kind_columns check (
    case kind
      when 'assumptions_saved' then
        actor_id is not null and reason is not null
        and assumption_set_id is not null and engine_run_id is not null
        and changes is not null and prediction is not null
        and subject_id is null and answer is null
      when 'item_dismissed' then
        actor_id is not null and reason is not null and subject_id is not null
        and assumption_set_id is null and engine_run_id is null
        and changes is null and prediction is null and answer is null
      when 'bank_account_confirmed' then
        actor_id is not null and answer is not null
        and subject_id is not null and subject_id ~ '^qb:account:.+$'
        and assumption_set_id is null and engine_run_id is null
        and changes is null and prediction is null
    end
  )
);
comment on table public.decision_events is
  'A company''s decisions history (S10.1.2): saved what-ifs, dismissals, confirmations. Never changed.';
-- One history entry per saved version.
create unique index decision_events_one_per_version on public.decision_events (assumption_set_id, company_id);
-- The history, newest first, 20 at a time (Arnav: "Everything, 20 at a time").
create index decision_events_history on public.decision_events (company_id, occurred_at desc, id desc);
create index decision_events_run_company on public.decision_events (engine_run_id, company_id);

-- ----- Who may be named, and versions in order -----------------------------------------------------------

-- The person the server says it acts for (its x-sq-actor header) must be the person the row names, so the
-- audit entry and the row never disagree about who did it. Outside a request (no header) there is nothing
-- to compare.
create function private.acting_person_is(p_user_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.request_header('x-sq-actor') is null
      or lower(private.request_header('x-sq-actor')) = lower(p_user_id::text);
$$;
revoke all on function private.acting_person_is(uuid) from public;
grant execute on function private.acting_person_is(uuid) to service_role;

-- The person's role in the company is `p_role` or higher (owner > admin > member > viewer). Unlike
-- private.has_role, it takes the person's ID, because these rows are written by the server's own key.
create function private.person_has_role(p_user_id uuid, p_company_id uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.role_rank(p_role) > 0
    and exists (
      select 1
        from public.memberships m
       where m.company_id = p_company_id
         and m.user_id = p_user_id
         and private.role_rank(m.role) >= private.role_rank(p_role)
    );
$$;
revoke all on function private.person_has_role(uuid, uuid, text) from public;
-- The insert triggers below run with the writer's rights: the server's own key.
grant execute on function private.person_has_role(uuid, uuid, text) to service_role;

create function private.assumption_sets_check_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_last integer;
begin
  if not private.acting_person_is(new.created_by) then
    raise exception 'the server acts for someone else than the person who saved this'
      using errcode = '42501';
  end if;
  if not private.person_has_role(new.created_by, new.company_id, 'admin') then
    raise exception 'only the company''s owner or an admin can save a what-if'
      using errcode = '42501';
  end if;
  select max(s.version) into v_last from public.assumption_sets s where s.company_id = new.company_id;
  if new.version <> coalesce(v_last, 0) + 1 then
    raise exception 'version % is not the next one: the last is %', new.version, coalesce(v_last, 0)
      using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.assumption_sets_check_insert() from public;

create trigger assumption_sets_check_insert before insert on public.assumption_sets
  for each row execute function private.assumption_sets_check_insert();

create function private.decision_events_check_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.acting_person_is(new.actor_id) then
    raise exception 'the server acts for someone else than the person who made this decision'
      using errcode = '42501';
  end if;
  if new.kind in ('assumptions_saved', 'bank_account_confirmed')
     and not private.person_has_role(new.actor_id, new.company_id, 'admin') then
    raise exception 'only the company''s owner or an admin can do this'
      using errcode = '42501';
  end if;
  -- Who may dismiss an action item is S13's to settle (S13.2.5); for now, anyone in the company, view-only
  -- included.
  if new.kind = 'item_dismissed' and not private.person_has_role(new.actor_id, new.company_id, 'viewer') then
    raise exception 'only a member of the company can dismiss its items'
      using errcode = '42501';
  end if;
  -- A saved what-if points at the run its save made: a run that succeeded, started by that save.
  if new.kind = 'assumptions_saved' and not exists (
    select 1
      from public.engine_runs r
     where r.id = new.engine_run_id
       and r.company_id = new.company_id
       and r.trigger = 'custom_saved'
       and r.status = 'succeeded'
  ) then
    raise exception 'a saved what-if needs the succeeded run its save made (trigger custom_saved)'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.decision_events_check_insert() from public;

create trigger decision_events_check_insert before insert on public.decision_events
  for each row execute function private.decision_events_check_insert();

-- ----- Never changed or deleted --------------------------------------------------------------------------

create function private.history_rows_no_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% is never changed or emptied: save a new version or record a new decision instead',
    tg_table_name;
end;
$$;
revoke all on function private.history_rows_no_update() from public;

create function private.history_rows_no_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_trigger_depth() > 1 then
    return old; -- a company being removed takes its history with it, through the foreign keys
  end if;
  raise exception '% is never deleted: the history is kept', tg_table_name;
end;
$$;
revoke all on function private.history_rows_no_delete() from public;

create trigger assumption_sets_no_update before update on public.assumption_sets
  for each row execute function private.history_rows_no_update();
create trigger decision_events_no_update before update on public.decision_events
  for each row execute function private.history_rows_no_update();
create trigger assumption_sets_no_delete before delete on public.assumption_sets
  for each row execute function private.history_rows_no_delete();
create trigger decision_events_no_delete before delete on public.decision_events
  for each row execute function private.history_rows_no_delete();
-- A truncate skips row triggers (and the audit log), so it is refused on its own, as on audit_log.
create trigger assumption_sets_no_truncate before truncate on public.assumption_sets
  for each statement execute function private.history_rows_no_update();
create trigger decision_events_no_truncate before truncate on public.decision_events
  for each statement execute function private.history_rows_no_update();

-- ----- The audit log (S10.1.4) ----------------------------------------------------------------------------

-- The accounts tables' row trigger: it copies only state fields (status, role, active, plan_code, is_test),
-- which these tables don't have, so an entry holds who, what, which row and when, never a reason, a rate,
-- an amount or a prediction. The server names the person in its `x-sq-actor` header.
create trigger assumption_sets_audit after insert or update or delete on public.assumption_sets
  for each row execute function private.audit_row_change();
create trigger decision_events_audit after insert or update or delete on public.decision_events
  for each row execute function private.audit_row_change();

-- ----- Who reads and writes --------------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['assumption_sets', 'decision_events'] loop
    execute format('alter table public.%I enable row level security', t);
    -- Supabase grants every role everything on a new table; take it all back, then give only what's needed.
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert on public.%I to service_role', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (private.can_read_company_data(company_id))',
      t || '_select', t
    );
  end loop;
end;
$$;

-- ----- A saved what-if line in the saved results (loose end 1) ---------------------------------------------

-- `custom` holds only the forecast's own results, the ones Base, Best and Worst have (packages/engine
-- src/result-rows.ts), plus each month's hire cost: never a card's number. The same list is in
-- packages/db/src/decisions (CUSTOM_RESULT_METRICS), and a test checks the two match.
alter table public.engine_results drop constraint engine_results_scenario_check;
alter table public.engine_results add constraint engine_results_scenario_check
  check (scenario in ('', 'base', 'best', 'worst', 'custom'));
alter table public.engine_results add constraint engine_results_custom_forecast_only check (
  scenario <> 'custom'
  or metric in (
    'growth_revenue_raw',
    'growth_cost_raw',
    'projected_runway_month',
    'projected_runway_months_from_now',
    'lowest_projected_balance',
    'lowest_projected_balance_month',
    'cash_flow_positive_month',
    'forecast_cash_revenue',
    'forecast_cash_burn',
    'forecast_net_burn',
    'forecast_ending_cash',
    'forecast_revenue_rate_used',
    'forecast_cost_rate_used',
    'forecast_revenue_capped',
    'forecast_cost_capped',
    'forecast_hire_cost',
    'projected_runway_status:runs_out',
    'projected_runway_status:more_than_24_months',
    'projected_runway_status:out_of_cash_now'
  )
);
