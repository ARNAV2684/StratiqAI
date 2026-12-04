-- S12.4.2 · "Pause memory" (S12 chunk D, Wave 4, 4 Dec 2026).
--
-- Arnav, 4 Dec 2026 (multiple choice): pause stops "Both" (Nova catches no new memory and uses none in
-- answers; nothing is deleted) for "The whole company" (one switch; anyone who can edit memories, everyone
-- except viewers, flips it; the page shows who paused it and when).
--
--   * One row per company that has touched the switch; no row means not paused.
--   * Only the server's own key writes, and only naming a person (`x-sq-actor`) who holds at least
--     `member` in the company. A write with no named person is refused outright, whoever makes it
--     (unlike memories, whose system writes name no one): pause is always someone's act.
--   * While paused, the database refuses every new memory (commands, decisions, the after-chat job):
--     a missed check in the app can't catch one. Keep, edit, forget, turn down and end still work.
--   * The audit log records each pause and resume (who, when); there are no words to leave out.
-- No function here is `security definer` (lesson E69). Every function is in `private`.

create table public.memory_settings (
  company_id uuid primary key references public.companies (id) on delete cascade,
  paused boolean not null default false,
  changed_at timestamptz not null default clock_timestamp(),
  changed_by uuid references public.profiles (id) on delete set null
);
comment on table public.memory_settings is
  'S12.4.2 · Pause memory, for the whole company: while paused Nova keeps no new memory and uses none. No row = not paused.';

-- The foreign key to profiles is served by its own index (the advisors flag unindexed foreign keys).
create index memory_settings_changed_by on public.memory_settings (changed_by) where changed_by is not null;

-- ----- Who may flip it --------------------------------------------------------------------------------

create function private.memory_settings_check()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_actor uuid := private.memory_actor();
begin
  if v_actor is null then
    raise exception 'pausing memory needs a named person' using errcode = '42501';
  end if;
  if not private.person_has_role(v_actor, new.company_id, 'member') then
    raise exception 'only a member who can edit memories may pause them' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.company_id is distinct from old.company_id then
    raise exception 'the switch keeps its company' using errcode = '23514';
  end if;
  -- Who and when come from the database, never from the request body.
  new.changed_by := v_actor;
  new.changed_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function private.memory_settings_check() from public;
create trigger memory_settings_check before insert or update on public.memory_settings
  for each row execute function private.memory_settings_check();

create trigger memory_settings_audit_insert_delete after insert or delete on public.memory_settings
  for each row execute function private.audit_row_change();
create trigger memory_settings_audit_update after update on public.memory_settings
  for each row when (old.paused is distinct from new.paused)
  execute function private.audit_row_change();

-- ----- While paused, nothing new is kept --------------------------------------------------------------

create function private.memories_refuse_while_paused()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.memory_settings s where s.company_id = new.company_id and s.paused) then
    raise exception 'memory is paused for this company' using errcode = 'P0001', hint = 'memory_paused';
  end if;
  return new;
end;
$$;
revoke all on function private.memories_refuse_while_paused() from public;
create trigger memories_refuse_while_paused before insert on public.memories
  for each row execute function private.memories_refuse_while_paused();

-- ----- Who reads, who writes --------------------------------------------------------------------------

alter table public.memory_settings enable row level security;
revoke all on public.memory_settings from anon, authenticated, service_role;
grant select on public.memory_settings to authenticated;
-- The server, acting for a person: pause and resume. No delete: the switch's history is the audit log.
grant select, insert, update on public.memory_settings to service_role;
create policy memory_settings_select on public.memory_settings
  for select to authenticated
  using (private.can_read_company_data(company_id));
