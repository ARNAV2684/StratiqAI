-- S11.4.5, S11.3.4 · What gets saved for review (S11 Wave 3, chunk J, 2 Dec 2026). The design: S11's page,
-- "Chunk J", and docs/ai/wiring.md.
--
--   * nova_answer_feedback: a founder's thumb (up or down) on one of Nova's answers, with an optional note.
--     One per answer: the asker's latest. Removed with its answer (so with its chat: deleted, or 12 months old).
--   * nova_checker_failures: every draft the number checker blocked, never shown to anyone: the question, the
--     draft, the numbers that failed, which attempt, the model and the prompt version (packages/ai
--     `CheckerFailureRecord`). Removed with its chat.
--
-- Arnav, 2 Dec 2026: "You go with all recommended options and build". The choices taken:
--   * kept as long as the chat: both cascade from it, so `purge_nova_data` needs no change;
--   * who sees it, following his "Only with break-glass" for staff (30 Nov): StratiqAI admin and support staff
--     see a summary of every row (when, which company, the attempt, the model, how many numbers failed, up or
--     down, whether there is a note) through `nova_review_blocked()` and `nova_review_feedback()`; the
--     question, the draft, the numbers and the note only under an open break-glass for that company. Sales
--     staff see none of it. The asker reads their own thumb back (to show it when the chat is reopened).
-- Only the server's own key writes, naming the person in its `x-sq-actor` header (as for chats). The audit
-- log has each row added, changed and removed, never its words (the row trigger copies no free text).

-- ----- nova_answer_feedback -----------------------------------------------------------------------------

create table public.nova_answer_feedback (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- The answer: one feedback row per answer, removed with it.
  message_id uuid not null unique references public.conversation_messages (id) on delete cascade,
  -- Who gave it: the person who asked (checked below).
  user_id uuid not null,
  rating text not null check (rating in ('up', 'down')),
  -- Optional; trimmed by the server. Up to 500 characters (apps/app lib/nova/feedback.ts `NOTE_MAX`).
  note text check (note is null or (note = btrim(note) and char_length(note) between 1 and 500)),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
comment on table public.nova_answer_feedback is
  'A founder''s thumb up or down on one of Nova''s answers, with an optional note (S11.4.5). Removed with its answer.';
create index nova_answer_feedback_newest on public.nova_answer_feedback (created_at desc, id desc);
create index nova_answer_feedback_company on public.nova_answer_feedback (company_id);

-- A thumb goes on an answer in the person's own chat, while the chat is shown, written for that person.
create function private.nova_answer_feedback_check()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_owner uuid;
  v_hidden timestamptz;
begin
  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id or new.company_id is distinct from old.company_id
       or new.message_id is distinct from old.message_id or new.user_id is distinct from old.user_id
       or new.created_at is distinct from old.created_at then
      raise exception 'only a thumb and its note change' using errcode = '42501';
    end if;
    new.updated_at := clock_timestamp();
  end if;
  select c.user_id, c.hidden_at into v_owner, v_hidden
    from public.conversation_messages m
    join public.conversations c on c.id = m.conversation_id and c.company_id = m.company_id
   where m.id = new.message_id and m.company_id = new.company_id and m.role = 'assistant';
  if not found then
    raise exception 'feedback goes on one of Nova''s answers in this company' using errcode = '23503';
  end if;
  if v_owner is distinct from new.user_id then
    raise exception 'only the person who asked rates the answer' using errcode = '42501';
  end if;
  if not private.nova_acting_for(new.user_id) then
    raise exception 'the server acts for someone else than the person who asked' using errcode = '42501';
  end if;
  if not private.person_has_role(new.user_id, new.company_id, 'viewer') then
    raise exception 'only a member of the company can rate Nova''s answers' using errcode = '42501';
  end if;
  if v_hidden is not null then
    raise exception 'a deleted chat''s answers can''t be rated: bring it back first' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.nova_answer_feedback_check() from public;

create trigger nova_answer_feedback_check before insert or update on public.nova_answer_feedback
  for each row execute function private.nova_answer_feedback_check();

-- ----- nova_checker_failures ----------------------------------------------------------------------------

create table public.nova_checker_failures (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  -- The chat the question was asked in; removed with it.
  conversation_id uuid not null,
  question text not null check (char_length(question) between 1 and 4000),
  -- The draft the checker refused. Never shown to the founder.
  draft text not null check (char_length(draft) between 1 and 20000),
  -- The numbers that failed (packages/ai `FailedNumber[]`).
  failures jsonb not null check (jsonb_typeof(failures) = 'array'),
  failed_count integer generated always as (jsonb_array_length(failures)) stored,
  -- 1 = the first draft failed; 2 = the rewrite failed too.
  attempt smallint not null check (attempt in (1, 2)),
  model text not null check (char_length(model) between 1 and 100),
  prompt_version text not null check (char_length(prompt_version) between 1 and 100),
  created_at timestamptz not null default clock_timestamp(),
  foreign key (conversation_id, company_id)
    references public.conversations (id, company_id) on delete cascade
);
comment on table public.nova_checker_failures is
  'Every draft Nova''s number checker blocked, for review (S11.3.4). Never shown to founders; removed with its chat.';
create index nova_checker_failures_newest on public.nova_checker_failures (created_at desc, id desc);
create index nova_checker_failures_chat on public.nova_checker_failures (conversation_id);
create index nova_checker_failures_company on public.nova_checker_failures (company_id);

-- Written by the server for the chat's own person, while they are in the company.
create function private.nova_checker_failures_check_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  select c.user_id into v_owner
    from public.conversations c
   where c.id = new.conversation_id and c.company_id = new.company_id;
  if not found then
    raise exception 'no such chat in this company' using errcode = '23503';
  end if;
  if not private.nova_acting_for(v_owner) then
    raise exception 'the server acts for someone else than the person who asked' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.nova_checker_failures_check_insert() from public;

create trigger nova_checker_failures_check_insert before insert on public.nova_checker_failures
  for each row execute function private.nova_checker_failures_check_insert();

-- ----- The audit log ------------------------------------------------------------------------------------

-- Who, which row, when; on a change, which fields changed. Never the note, question, draft or numbers.
create trigger nova_answer_feedback_audit after insert or update or delete on public.nova_answer_feedback
  for each row execute function private.audit_row_change();
create trigger nova_checker_failures_audit after insert or delete on public.nova_checker_failures
  for each row execute function private.audit_row_change();

-- ----- Who writes and reads -----------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['nova_answer_feedback', 'nova_checker_failures'] loop
    execute format('alter table public.%I enable row level security', t);
    -- Supabase grants every role everything on a new table; take it all back, then give only what's needed.
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end;
$$;

-- The server: a thumb is given, or changed (the last one counts). Times are the database's own.
grant select, insert (id, company_id, message_id, user_id, rating, note), update (rating, note)
  on public.nova_answer_feedback to service_role;
-- A blocked draft is only ever added.
grant select, insert (id, company_id, conversation_id, question, draft, failures, attempt, model, prompt_version)
  on public.nova_checker_failures to service_role;

-- The words: the asker reads their own thumb and note; staff only under an open break-glass for the company.
create policy nova_answer_feedback_select on public.nova_answer_feedback
  for select to authenticated
  using (
    (user_id = (select auth.uid()) and private.is_member(company_id))
    or private.has_break_glass(company_id)
  );

create policy nova_checker_failures_select on public.nova_checker_failures
  for select to authenticated
  using (private.has_break_glass(company_id));

-- The summary, for the admin console's "Nova review" list: StratiqAI admin and support staff only, no words.
-- `words_open` says whether the caller holds an open break-glass for that company (then the words can be read
-- from the table itself).
create function public.nova_review_blocked(p_limit integer default 100)
returns table (
  id uuid,
  company_id uuid,
  company_name text,
  created_at timestamptz,
  attempt smallint,
  failed_count integer,
  model text,
  prompt_version text,
  words_open boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.company_id, c.name, f.created_at, f.attempt, f.failed_count, f.model, f.prompt_version,
         private.has_break_glass(f.company_id)
    from public.nova_checker_failures f
    join public.companies c on c.id = f.company_id
   where private.is_staff('admin') or private.is_staff('support')
   order by f.created_at desc, f.id desc
   limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;

create function public.nova_review_feedback(p_limit integer default 100)
returns table (
  id uuid,
  company_id uuid,
  company_name text,
  created_at timestamptz,
  updated_at timestamptz,
  rating text,
  has_note boolean,
  words_open boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.company_id, c.name, f.created_at, f.updated_at, f.rating, f.note is not null,
         private.has_break_glass(f.company_id)
    from public.nova_answer_feedback f
    join public.companies c on c.id = f.company_id
   where private.is_staff('admin') or private.is_staff('support')
   order by f.created_at desc, f.id desc
   limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;

revoke all on function public.nova_review_blocked(integer) from public, anon;
revoke all on function public.nova_review_feedback(integer) from public, anon;
grant execute on function public.nova_review_blocked(integer) to authenticated;
grant execute on function public.nova_review_feedback(integer) to authenticated;
