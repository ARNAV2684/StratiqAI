-- S13.2.1, S13.2.2 · The "Action required" list: `action_items` (S13 chunk D, Wave 4, 3 Dec 2026).
-- The rules that raise items: docs/engine/checks.md. The job that keeps the list: packages/jobs/src/checks.
--
--   * One row is one problem one rule found for one company: the rule and its version, the priority, the
--     plain-English message and how to fix it, what "View records" opens, whether it goes in the morning
--     email, when it was first and last seen (and the runs), and its status.
--   * One problem, one live item: while an item with the same "same problem" key is open or dismissed, a
--     second one is refused, here in the database as well as in the job.
--   * Status: open → dismissed (with a reason and who, chunk G) → resolved, or open → resolved. Resolved is
--     final: if the same problem comes back later, it is a new item (Arnav, 3 Dec 2026: "Close it, then a
--     new one").
--
-- Only the server's own key writes (the checks job; chunk G's dismissal goes through the server too).
-- A company's members read their own company's items; staff only on break-glass (can_read_company_data).
-- No function here is `security definer` in `public` (lesson E69).

create table public.action_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- The rule that raised it, its version, and the catalogue's version line (checks.md).
  rule text not null check (rule ~ '^[a-z][a-z_]{0,59}$'),
  rule_version integer not null check (rule_version >= 1),
  checks_version text not null check (char_length(checks_version) between 1 and 60),
  priority text not null check (priority in ('high', 'medium', 'low', 'good_news')),
  -- The "same problem" key (`possible_duplicate:1304|1310`): one live item per key.
  problem_key text not null check (char_length(problem_key) between 1 and 300),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  message text not null check (char_length(btrim(message)) between 1 and 1000),
  fix text not null check (char_length(btrim(fix)) between 1 and 1000),
  -- What "View records" opens: {"kind":"page","page":…} or {"kind":"records","metric":…,"period":…,"scenario":…}.
  view_target jsonb not null check (jsonb_typeof(view_target) = 'object' and view_target ->> 'kind' in ('page', 'records')),
  -- High and Medium go in the morning email; Low never; good news at most one (chunk E picks).
  in_email boolean not null,
  status text not null default 'open' check (status in ('open', 'dismissed', 'resolved')),
  first_seen_at timestamptz not null default clock_timestamp(),
  -- The run it came from; empty when a sync's connection check raised it.
  first_seen_run_id uuid,
  last_seen_at timestamptz not null default clock_timestamp(),
  last_seen_run_id uuid,
  resolved_at timestamptz,
  -- A dismissal (chunk G): when, who and why. Kept when the item later resolves.
  dismissed_at timestamptz,
  dismissed_by uuid references public.profiles (id) on delete set null,
  dismiss_reason text check (dismiss_reason is null or char_length(btrim(dismiss_reason)) between 1 and 2000),
  -- When the morning email carried it (chunk E), so it is never sent twice.
  emailed_at timestamptz,
  unique (id, company_id),
  foreign key (first_seen_run_id, company_id) references public.engine_runs (id, company_id) on delete cascade,
  foreign key (last_seen_run_id, company_id) references public.engine_runs (id, company_id) on delete cascade,
  check (last_seen_at >= first_seen_at),
  -- The key names its rule first (`possible_duplicate:…`).
  constraint action_items_key_names_rule check (left(problem_key, char_length(rule) + 1) = rule || ':'),
  -- Each status has its own dates: open has none; dismissed has its reason; resolved has its time.
  constraint action_items_status_columns check (
    case status
      when 'open' then resolved_at is null and dismissed_at is null and dismiss_reason is null
        and dismissed_by is null
      when 'dismissed' then resolved_at is null and dismissed_at is not null and dismiss_reason is not null
      when 'resolved' then resolved_at is not null
        and ((dismissed_at is null and dismiss_reason is null and dismissed_by is null)
          or (dismissed_at is not null and dismiss_reason is not null))
    end
  )
);
comment on table public.action_items is
  'The "Action required" list (S13.2.1): one row per problem a check found; one live item per problem; resolved is final.';
comment on column public.action_items.problem_key is
  'The rule''s "same problem" key (docs/engine/checks.md). Only one open or dismissed item per company and key.';

-- One problem, one live item (S13.2.2).
create unique index action_items_one_live_per_problem on public.action_items (company_id, problem_key)
  where status in ('open', 'dismissed');
-- The list, most important first; the job's read of the live items.
create index action_items_by_company on public.action_items (company_id, status, priority, first_seen_at desc);
-- The two run links (foreign keys) are served by their own indexes.
create index action_items_first_seen_run on public.action_items (first_seen_run_id, company_id)
  where first_seen_run_id is not null;
create index action_items_last_seen_run on public.action_items (last_seen_run_id, company_id)
  where last_seen_run_id is not null;

-- ----- What a change may do ---------------------------------------------------------------------------

-- An item keeps what it is about; its status only moves forward; a resolved item never changes.
create function private.action_items_check_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'resolved' then
    raise exception 'a resolved item never changes; a returning problem is a new item'
      using errcode = '23514';
  end if;
  if (new.company_id, new.rule, new.problem_key, new.first_seen_at, new.first_seen_run_id)
     is distinct from (old.company_id, old.rule, old.problem_key, old.first_seen_at, old.first_seen_run_id) then
    raise exception 'an item keeps its company, rule, problem and first sighting' using errcode = '23514';
  end if;
  if old.status = 'dismissed' and new.status = 'open' then
    raise exception 'a dismissed item is never opened again' using errcode = '23514';
  end if;
  if old.status = 'dismissed' and new.status in ('dismissed', 'resolved')
     and (new.dismissed_at, new.dismissed_by, new.dismiss_reason)
       is distinct from (old.dismissed_at, old.dismissed_by, old.dismiss_reason) then
    raise exception 'a dismissal is kept as it was made' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.action_items_check_update() from public;

create trigger action_items_check_update before update on public.action_items
  for each row execute function private.action_items_check_update();

-- The audit log: every item raised, dismissed or resolved (which fields changed, status before and after).
-- Being seen again on the next run (last seen, new wording) is not an event.
create trigger action_items_audit_insert_delete after insert or delete on public.action_items
  for each row execute function private.audit_row_change();
create trigger action_items_audit_update after update on public.action_items
  for each row
  when (
    (old.status, old.dismissed_at, old.dismissed_by, old.dismiss_reason, old.emailed_at)
    is distinct from
    (new.status, new.dismissed_at, new.dismissed_by, new.dismiss_reason, new.emailed_at)
  )
  execute function private.audit_row_change();

-- ----- Who reads, who writes ----------------------------------------------------------------------------

alter table public.action_items enable row level security;

revoke all on public.action_items from anon, authenticated, service_role;
grant select on public.action_items to authenticated;
-- The checks job: raise, see again, resolve. No delete: the list is history.
grant select, insert, update on public.action_items to service_role;

create policy action_items_select on public.action_items
  for select to authenticated
  using (private.can_read_company_data(company_id));
