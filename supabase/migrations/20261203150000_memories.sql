-- S12.1.2, S12.1.3, S12.3.2 · What Nova remembers: the `memories` table, its locks and its meaning index
-- (S12 chunk A, Wave 4, 3 Dec 2026). The model: docs/ai/memory-model.md; the six kinds: ADR-0095; the
-- helper that makes the fingerprints (gte-small, length 384, inside Supabase's own functions): ADR-0025.
--
--   * One row is one memory of one company: its kind, its words, the dates and amounts the founder
--     stated, the sentence or decision it came from, its status and when it holds.
--   * Proposed memories are never used: recall (`match_memories`) and its index read only kept ones.
--   * Forgotten means gone: forgetting empties the words, the stated figures, the quote and the
--     fingerprint, in the database itself. Only the kind and the dates of each step stay, for the audit log.
--
-- Arnav's choices (3 Dec 2026, multiple choice, all four recommended):
--   * who sees a company's memories: "Everyone who sees the numbers" (owner, admin, member, viewer);
--   * who keeps, edits or forgets one: "Everyone except viewers";
--   * who sees a suggestion before it's kept: "Only the person who chatted";
--   * StratiqAI staff: "Only with break-glass", the same as chats and numbers.
--
-- Only the server's own key writes. A person's act names them in its `x-sq-actor` header and the database
-- checks their role, as the chat tables do. Nova's proposals (the capture job) and the system's memories
-- (from the decisions history, and chat summaries) carry no person and need no header.

-- ----- memories -----------------------------------------------------------------------------------------

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  kind text not null
    check (kind in ('decision', 'assumption', 'plan', 'context', 'preference', 'summary')),
  status text not null default 'proposed'
    check (status in ('proposed', 'confirmed', 'edited', 'forgotten')),
  -- The memory in plain words. Emptied when forgotten.
  body text check (body is null or char_length(btrim(body)) between 1 and 1000),
  -- A short key for "the same thing" ("seed round"), so a newer statement can replace an older one.
  topic text check (topic is null or char_length(btrim(topic)) between 1 and 80),
  -- The dates and amounts the founder stated: {"dates": [...], "amounts": [...]}. Never a number from
  -- the books. Its inner shape is checked by @stratiq/db's memories module.
  stated jsonb check (
    stated is null or (jsonb_typeof(stated) = 'object' and (stated - 'dates' - 'amounts') = '{}'::jsonb)
  ),
  -- Where it came from.
  source_kind text not null check (source_kind in ('chat', 'decision', 'memory_page', 'chat_summary')),
  source_conversation_id uuid,
  source_message_id uuid,
  -- The exact sentence it came from. Emptied when forgotten.
  source_quote text check (source_quote is null or char_length(btrim(source_quote)) between 1 and 1000),
  source_event_id uuid,
  -- Who wrote it: a member who said or typed it, Nova (a proposal), or the system.
  author_kind text not null check (author_kind in ('member', 'nova', 'system')),
  author_user_id uuid,
  -- A proposal's person: whose chat it came from, and the only one who sees it before it's kept.
  chat_user_id uuid,
  -- Nova's proposals only: how sure the capture is.
  confidence numeric(3, 2) check (confidence is null or confidence between 0 and 1),
  -- When it holds. A replaced memory gets its end date and the newer memory's id.
  valid_from date,
  valid_to date,
  replaced_by_id uuid,
  -- Its meaning fingerprint (gte-small, ADR-0025). Empty until made, emptied when the words change.
  fingerprint extensions.vector(384),
  created_at timestamptz not null default clock_timestamp(),
  confirmed_at timestamptz,
  confirmed_by uuid,
  edited_at timestamptz,
  edited_by uuid,
  forgotten_at timestamptz,
  forgotten_by uuid,
  unique (id, company_id),
  check (valid_to is null or valid_from is null or valid_to >= valid_from),
  check (replaced_by_id is null or replaced_by_id <> id),
  -- Forgotten means no words left; anything else has its words.
  constraint memories_forgotten_is_empty check (
    case
      when status = 'forgotten' then
        body is null and topic is null and stated is null and source_quote is null and fingerprint is null
        and forgotten_at is not null
      else body is not null and forgotten_at is null and forgotten_by is null
    end
  ),
  constraint memories_kept_has_time check (
    status not in ('confirmed', 'edited') or confirmed_at is not null
  ),
  constraint memories_edited_has_time check (status <> 'edited' or edited_at is not null),
  -- Who wrote it decides what it may be.
  constraint memories_author check (
    case author_kind
      when 'member' then author_user_id is not null and confidence is null
        and source_kind in ('chat', 'memory_page')
      when 'nova' then author_user_id is null and chat_user_id is not null and confidence is not null
        and source_kind = 'chat'
      when 'system' then author_user_id is null and confidence is null
        and source_kind in ('decision', 'chat_summary')
    end
  ),
  constraint memories_proposed_is_novas check (status <> 'proposed' or author_kind = 'nova'),
  -- Each source fills its own columns.
  constraint memories_source check (
    case source_kind
      when 'chat' then source_conversation_id is not null and source_event_id is null
      when 'memory_page' then source_conversation_id is null and source_message_id is null
        and source_event_id is null
      when 'decision' then kind = 'decision' and source_event_id is not null
        and source_conversation_id is null and source_message_id is null
      when 'chat_summary' then kind = 'summary' and source_conversation_id is not null
        and source_event_id is null
    end
  ),
  -- A chat summary keeps the topic and what was left open, never amounts (ADR-0095).
  constraint memories_summary_no_amounts check (kind <> 'summary' or stated is null or not (stated ? 'amounts'))
);
comment on table public.memories is
  'What Nova remembers about a company (S12.1.2, ADR-0095): six kinds, each with its source. Proposed ones are never used; forgotten ones keep no words.';
comment on column public.memories.stated is
  'The dates and amounts the founder stated. Nova repeats one only labelled "you told me" (S12.3.4).';

-- The company's memories by status and kind (the page, and recall's filters).
create index memories_by_company on public.memories (company_id, status, kind, created_at desc);
-- A person's open suggestions.
create index memories_proposed_for on public.memories (company_id, chat_user_id)
  where status = 'proposed';
-- One memory per decision in the history (S12.2.4).
create unique index memories_one_per_decision on public.memories (source_event_id)
  where source_kind = 'decision';
-- Recall's meaning search (S12.3.2): kept, current memories with a fingerprint only.
create index memories_fingerprint on public.memories
  using hnsw (fingerprint extensions.vector_cosine_ops)
  where status in ('confirmed', 'edited') and replaced_by_id is null and fingerprint is not null;

-- ----- Who may write what -------------------------------------------------------------------------------

-- The person the server acts for, from its `x-sq-actor` header; null when it names no one.
create function private.memory_actor()
returns uuid
language sql
stable
set search_path = ''
as $$
  select case
    when private.request_header('x-sq-actor') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.request_header('x-sq-actor')::uuid
  end;
$$;
revoke all on function private.memory_actor() from public;
grant execute on function private.memory_actor() to service_role;

-- A person's act on a memory: the server names them, and they hold at least `p_role` in the company.
-- The database owner (migrations, tests set up as the owner) passes.
create function private.memory_person_may(p_company_id uuid, p_role text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user <> 'service_role'
      or (private.memory_actor() is not null
          and private.person_has_role(private.memory_actor(), p_company_id, p_role));
$$;
revoke all on function private.memory_person_may(uuid, text) from public;
grant execute on function private.memory_person_may(uuid, text) to service_role;

create function private.memories_check_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- A memory starts as a proposal (Nova's) or kept (a member's, or the system's). The database keeps the
  -- times: nothing is backdated.
  if new.status not in ('proposed', 'confirmed') then
    raise exception 'a memory starts proposed or kept' using errcode = '23514';
  end if;
  if new.replaced_by_id is not null then
    raise exception 'a new memory replaces others; it isn''t replaced yet' using errcode = '23514';
  end if;
  new.created_at := clock_timestamp();
  new.edited_at := null;
  new.edited_by := null;
  new.forgotten_at := null;
  new.forgotten_by := null;
  new.confirmed_at := case when new.status = 'confirmed' then clock_timestamp() end;
  new.confirmed_by := case when new.author_kind = 'member' then new.author_user_id end;

  if new.author_kind = 'member' then
    if new.status <> 'confirmed' then
      raise exception 'what a member tells Nova to remember is kept at once' using errcode = '23514';
    end if;
    if current_user = 'service_role' and private.memory_actor() is distinct from new.author_user_id then
      raise exception 'the server acts for someone else than the person who said this'
        using errcode = '42501';
    end if;
    if not private.person_has_role(new.author_user_id, new.company_id, 'member') then
      raise exception 'only the company''s owner, admins and members keep memories'
        using errcode = '42501';
    end if;
  elsif new.author_kind = 'nova' then
    if new.status <> 'proposed' then
      raise exception 'what Nova suggests waits for the person to keep it' using errcode = '23514';
    end if;
    -- Suggestions go only to people who can keep them.
    if not private.person_has_role(new.chat_user_id, new.company_id, 'member') then
      raise exception 'a suggestion goes only to an owner, admin or member of the company'
        using errcode = '42501';
    end if;
  elsif new.status <> 'confirmed' then
    raise exception 'the system''s memories come from things already done' using errcode = '23514';
  end if;

  -- The source belongs to the same company (and, for a chat, to the right person).
  if new.source_kind in ('chat', 'chat_summary') then
    if not exists (
      select 1
        from public.conversations c
       where c.id = new.source_conversation_id
         and c.company_id = new.company_id
         and (new.source_kind = 'chat_summary' or c.user_id = coalesce(new.chat_user_id, new.author_user_id))
    ) then
      raise exception 'the chat it came from isn''t this person''s, in this company'
        using errcode = '23514';
    end if;
    if new.source_message_id is not null and not exists (
      select 1
        from public.conversation_messages m
       where m.id = new.source_message_id
         and m.conversation_id = new.source_conversation_id
         and m.role = 'user'
    ) then
      raise exception 'the sentence it came from is a question in that chat' using errcode = '23514';
    end if;
  end if;
  if new.source_kind = 'chat' and new.source_quote is null then
    raise exception 'a memory from a chat keeps the sentence it came from' using errcode = '23514';
  end if;
  if new.source_kind = 'decision' and not exists (
    select 1 from public.decision_events e where e.id = new.source_event_id and e.company_id = new.company_id
  ) then
    raise exception 'the decision it came from isn''t this company''s' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.memories_check_insert() from public;

create trigger memories_check_insert before insert on public.memories
  for each row execute function private.memories_check_insert();

-- A memory changes in these ways only:
--   * its person keeps a suggestion, as it is or edited;
--   * an owner, admin or member edits a kept memory's words, topic, stated figures or dates;
--   * a newer memory replaces it (its end date and the newer one's id);
--   * the system fills in its fingerprint;
--   * it is forgotten: by its person while a suggestion, by an owner, admin or member once kept.
-- Forgetting empties it here, so no code path can forget to. A forgotten memory never changes again.
create function private.memories_check_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_actor uuid := private.memory_actor();
  v_server boolean := current_user = 'service_role';
  v_words_changed boolean := (new.body, new.topic, new.stated, new.valid_from)
    is distinct from (old.body, old.topic, old.stated, old.valid_from);
begin
  if old.status = 'forgotten' then
    raise exception 'a forgotten memory never comes back' using errcode = '23514';
  end if;
  if (new.id, new.company_id, new.kind, new.source_kind, new.source_conversation_id, new.source_message_id,
      new.source_quote, new.source_event_id, new.author_kind, new.author_user_id, new.chat_user_id,
      new.confidence, new.created_at)
     is distinct from
     (old.id, old.company_id, old.kind, old.source_kind, old.source_conversation_id, old.source_message_id,
      old.source_quote, old.source_event_id, old.author_kind, old.author_user_id, old.chat_user_id,
      old.confidence, old.created_at)
     and new.status <> 'forgotten' then
    raise exception 'a memory''s company, kind, source and author never change' using errcode = '23514';
  end if;

  -- Forgetting.
  if new.status = 'forgotten' then
    if old.status = 'proposed' then
      if v_server and v_actor is distinct from old.chat_user_id then
        raise exception 'only the person it was suggested to can turn a suggestion down'
          using errcode = '42501';
      end if;
    elsif not private.memory_person_may(old.company_id, 'member') then
      raise exception 'only the company''s owner, admins and members forget memories'
        using errcode = '42501';
    end if;
    -- Everything but the kind, the source's kind and the dates goes; the source's ids stay so the audit
    -- can say where a forgotten memory had come from, never what it said.
    new := old;
    new.status := 'forgotten';
    new.body := null;
    new.topic := null;
    new.stated := null;
    new.source_quote := null;
    new.fingerprint := null;
    new.forgotten_at := clock_timestamp();
    new.forgotten_by := v_actor;
    return new;
  end if;

  new.confirmed_at := old.confirmed_at;
  new.confirmed_by := old.confirmed_by;
  new.edited_at := old.edited_at;
  new.edited_by := old.edited_by;
  new.forgotten_at := null;
  new.forgotten_by := null;

  if old.status = 'proposed' then
    if new.status = 'proposed' then
      -- Only the system's fingerprint changes on a suggestion.
      if v_words_changed or new.valid_to is distinct from old.valid_to
         or new.replaced_by_id is distinct from old.replaced_by_id then
        raise exception 'a suggestion is kept or turned down, not changed' using errcode = '23514';
      end if;
    elsif new.status in ('confirmed', 'edited') then
      if v_server and v_actor is distinct from old.chat_user_id then
        raise exception 'only the person it was suggested to can keep it' using errcode = '42501';
      end if;
      if not private.person_has_role(old.chat_user_id, old.company_id, 'member') then
        raise exception 'only the company''s owner, admins and members keep memories'
          using errcode = '42501';
      end if;
      if new.status = 'confirmed' and v_words_changed then
        raise exception 'a suggestion kept with changes is "edited"' using errcode = '23514';
      end if;
      new.confirmed_at := clock_timestamp();
      new.confirmed_by := coalesce(v_actor, old.chat_user_id);
      if new.status = 'edited' then
        new.edited_at := new.confirmed_at;
        new.edited_by := new.confirmed_by;
      end if;
    end if;
  else
    -- A kept memory stays kept: confirmed, or edited once its words change.
    if new.status not in ('confirmed', 'edited') or (old.status = 'edited' and new.status = 'confirmed') then
      raise exception 'a kept memory is edited or forgotten, never sent back' using errcode = '23514';
    end if;
    if v_words_changed or new.status <> old.status then
      if new.status <> 'edited' then
        raise exception 'a kept memory whose words change is "edited"' using errcode = '23514';
      end if;
      if not private.memory_person_may(old.company_id, 'member') then
        raise exception 'only the company''s owner, admins and members edit memories'
          using errcode = '42501';
      end if;
      new.edited_at := clock_timestamp();
      new.edited_by := v_actor;
    end if;
    if (new.valid_to, new.replaced_by_id) is distinct from (old.valid_to, old.replaced_by_id) then
      -- Replaced by the system (the newer statement), or by a person in the company.
      if v_server and v_actor is not null and not private.person_has_role(v_actor, old.company_id, 'member') then
        raise exception 'only the company''s owner, admins and members change what a memory holds'
          using errcode = '42501';
      end if;
      if new.replaced_by_id is not null and not exists (
        select 1
          from public.memories m
         where m.id = new.replaced_by_id
           and m.company_id = old.company_id
           and m.status in ('confirmed', 'edited')
      ) then
        raise exception 'a memory is replaced only by a kept memory of the same company'
          using errcode = '23514';
      end if;
    end if;
  end if;

  -- New words need a new fingerprint. (Compared as text: with an empty search_path the vector type's own
  -- `=` isn't in reach.)
  if v_words_changed and new.fingerprint::text is not distinct from old.fingerprint::text then
    new.fingerprint := null;
  end if;
  return new;
end;
$$;
revoke all on function private.memories_check_update() from public;

create trigger memories_check_update before update on public.memories
  for each row execute function private.memories_check_update();

-- Only a suggestion is ever deleted (turned down by its person, or cleared by the system). A kept memory is
-- forgotten instead, so the audit can show it was. A company's removal takes all of its memories.
create function private.memories_check_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'service_role' then
    if old.status <> 'proposed' then
      raise exception 'a kept memory is forgotten, not deleted' using errcode = '42501';
    end if;
    if private.memory_actor() is not null and private.memory_actor() <> old.chat_user_id then
      raise exception 'only the person it was suggested to can turn a suggestion down'
        using errcode = '42501';
    end if;
  end if;
  return old;
end;
$$;
revoke all on function private.memories_check_delete() from public;

create trigger memories_check_delete before delete on public.memories
  for each row execute function private.memories_check_delete();

-- The audit log: every memory added, kept, edited, replaced, forgotten or turned down: which fields
-- changed and the status before and after, never its words (private.audit_row_change). A fingerprint
-- being filled in is not an event.
create trigger memories_audit_insert_delete after insert or delete on public.memories
  for each row execute function private.audit_row_change();
create trigger memories_audit_update after update on public.memories
  for each row
  when (
    (old.status, old.body, old.topic, old.stated, old.valid_from, old.valid_to, old.replaced_by_id)
    is distinct from
    (new.status, new.body, new.topic, new.stated, new.valid_from, new.valid_to, new.replaced_by_id)
  )
  execute function private.audit_row_change();

-- ----- Who reads ----------------------------------------------------------------------------------------

-- Kept and forgotten memories: everyone in the company, and StratiqAI staff during an open break-glass.
-- A suggestion: only the person it was suggested to, while they are in the company.
create function private.can_read_memory(p_company_id uuid, p_status text, p_chat_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_status = 'proposed'
      then p_chat_user_id = (select auth.uid()) and private.is_member(p_company_id)
    else private.can_read_company_data(p_company_id)
  end;
$$;
revoke all on function private.can_read_memory(uuid, text, uuid) from public;
grant execute on function private.can_read_memory(uuid, text, uuid) to authenticated, service_role;

alter table public.memories enable row level security;
-- Supabase grants every role everything on a new table; take it all back, then give only what's needed.
revoke all on public.memories from anon, authenticated, service_role;
grant select on public.memories to authenticated;
-- The server: add, keep, edit, replace, fill in fingerprints, forget, turn down. Times are the database's.
grant select, delete,
  insert (id, company_id, kind, status, body, topic, stated, source_kind, source_conversation_id,
          source_message_id, source_quote, source_event_id, author_kind, author_user_id, chat_user_id,
          confidence, valid_from, valid_to, fingerprint),
  update (status, body, topic, stated, valid_from, valid_to, replaced_by_id, fingerprint)
  on public.memories to service_role;

create policy memories_select on public.memories
  for select to authenticated
  using (private.can_read_memory(company_id, status, chat_user_id));

-- ----- Recall's meaning search (S12.3.2; the recall step itself is chunk C) -----------------------------

-- The kept, current memories of a company closest in meaning to a fingerprint, closest first. It runs with
-- the caller's rights, so the table's policy still decides what comes back.
create function public.match_memories(
  p_company_id uuid,
  p_fingerprint extensions.vector(384),
  p_kinds text[] default null,
  p_limit integer default 8
)
returns table (id uuid, similarity double precision)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.id, 1 - (m.fingerprint operator(extensions.<=>) p_fingerprint) as similarity
    from public.memories m
   where m.company_id = p_company_id
     and m.status in ('confirmed', 'edited')
     and m.replaced_by_id is null
     and m.fingerprint is not null
     and (p_kinds is null or m.kind = any (p_kinds))
   order by m.fingerprint operator(extensions.<=>) p_fingerprint
   limit least(greatest(coalesce(p_limit, 8), 1), 50);
$$;
revoke all on function public.match_memories(uuid, extensions.vector, text[], integer) from public, anon;
grant execute on function public.match_memories(uuid, extensions.vector, text[], integer)
  to authenticated, service_role;
