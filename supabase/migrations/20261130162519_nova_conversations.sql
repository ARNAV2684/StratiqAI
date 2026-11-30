-- S11.5.1, S11.5.2, S11.5.3 · Nova's chats, what each question cost, and how long chats are kept
-- (S11 Wave 2, 30 Nov 2026). The design: docs/ai/wiring.md, sections 4 and 5.
--
--   * conversations: one chat, one person's, in one company. Its title is the first question.
--   * conversation_messages: every question and answer in a chat. An answer keeps its whole shape (its
--     sources, tiles, the tool calls and the run IDs behind it), the fact packs its tools returned (so a
--     later question in the chat can still say those numbers) and the run IDs on their own.
--   * nova_usage: when each question was accepted and what its answer cost, kept apart from the chats, so
--     hiding or deleting a chat never resets a person's rate limit or the company's spend this month
--     (Arnav, 30 Nov 2026: "$20 a month", "20 a minute, 200 a day"; packages/ai/src/limits).
--
-- Arnav's choices (30 Nov 2026, multiple choice):
--   * who reads a chat: "The person + owner/admins"; StratiqAI staff "Only with break-glass";
--   * deleting a chat: "Hidden, kept 30 days": it can be brought back for 30 days, then it is deleted;
--   * keeping chats: "12 months" after the last message.
-- Only the person hides or brings back their own chat; a hidden chat drops out of owners' and admins' view
-- (the person still sees it, to bring it back). Only the server's own key writes, naming the person in its
-- `x-sq-actor` header, and the database checks the person is the chat's and is in the company.
--
-- The clean-up (`purge_nova_data`) runs on demand; putting it on a nightly schedule is S13's.

-- ----- conversations ------------------------------------------------------------------------------------

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- Whose chat: their login. No foreign key, so the chat outlives a removed login until it expires.
  user_id uuid not null,
  -- The first question, shortened by the server.
  title text not null check (char_length(btrim(title)) between 1 and 200),
  created_at timestamptz not null default clock_timestamp(),
  -- The newest message; the 12 months are counted from here.
  last_message_at timestamptz not null default clock_timestamp(),
  -- Set when the person deletes the chat: hidden, kept 30 days, then deleted. Empty = shown.
  hidden_at timestamptz,
  check (last_message_at >= created_at),
  unique (id, company_id)
);
comment on table public.conversations is
  'One person''s chat with Nova (S11.5.1). Deleting hides it for 30 days; it is removed 12 months after its last message.';
-- A person's chats, newest first.
create index conversations_by_person on public.conversations (company_id, user_id, last_message_at desc, id desc);
-- The clean-up.
create index conversations_last_message on public.conversations (last_message_at);
create index conversations_hidden on public.conversations (hidden_at) where hidden_at is not null;

-- ----- conversation_messages ----------------------------------------------------------------------------

create table public.conversation_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  company_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  -- The question, or the answer's checked text.
  content text not null check (char_length(content) between 1 and 20000),
  -- assistant: the answer as Nova gave it (packages/ai `Answer`: sources, tiles, how sure, the tool calls).
  answer jsonb check (answer is null or jsonb_typeof(answer) = 'object'),
  -- assistant: the fact packs its tools returned, in order.
  fact_packs jsonb check (fact_packs is null or jsonb_typeof(fact_packs) = 'array'),
  -- assistant: the saved runs its numbers came from.
  run_ids text[],
  created_at timestamptz not null default clock_timestamp(),
  foreign key (conversation_id, company_id)
    references public.conversations (id, company_id) on delete cascade,
  constraint conversation_messages_role_columns check (
    case role
      when 'user' then answer is null and fact_packs is null and run_ids is null
      when 'assistant' then answer is not null and fact_packs is not null and run_ids is not null
    end
  )
);
comment on table public.conversation_messages is
  'Every question and answer in a chat with Nova (S11.5.1), with the facts and runs behind each answer. Never changed.';
create index conversation_messages_in_order on public.conversation_messages (conversation_id, created_at, id);

-- ----- nova_usage ---------------------------------------------------------------------------------------

create table public.nova_usage (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- Who asked: their login.
  user_id uuid not null,
  -- When the question was accepted (the rate limit counts these).
  asked_at timestamptz not null default clock_timestamp(),
  -- What its answer cost, in micro-dollars (0 for the free stand-in, and until the answer is done).
  cost_micro_usd bigint not null default 0 check (cost_micro_usd >= 0),
  model text not null check (char_length(model) between 1 and 100),
  -- The answer it paid for; emptied when the chat is deleted, the cost is kept.
  message_id uuid references public.conversation_messages (id) on delete set null
);
comment on table public.nova_usage is
  'When each question to Nova was accepted and what it cost (S11.5.2). Kept apart from chats; removed after 12 months.';
-- The company's spend this month, and one person's questions in the last day.
create index nova_usage_company_month on public.nova_usage (company_id, asked_at);
create index nova_usage_person_day on public.nova_usage (user_id, company_id, asked_at);
create index nova_usage_message on public.nova_usage (message_id) where message_id is not null;

-- ----- Who may write what -------------------------------------------------------------------------------

-- The person the server acts for (its `x-sq-actor` header) is the person the row is about. Unlike
-- private.acting_person_is, the server's own key must always name someone here: a server path that forgot
-- the header can't write a chat for anyone. (The database owner, in migrations and tests, may leave it out.)
create function private.nova_acting_for(p_user_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when private.request_header('x-sq-actor') is not null
      then lower(private.request_header('x-sq-actor')) = lower(p_user_id::text)
    else current_user <> 'service_role'
  end;
$$;
revoke all on function private.nova_acting_for(uuid) from public;
grant execute on function private.nova_acting_for(uuid) to service_role;

create function private.conversations_check_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.nova_acting_for(new.user_id) then
    raise exception 'the server acts for someone else than the person whose chat this is'
      using errcode = '42501';
  end if;
  if not private.person_has_role(new.user_id, new.company_id, 'viewer') then
    raise exception 'only a member of the company can talk to Nova about it'
      using errcode = '42501';
  end if;
  if new.hidden_at is not null then
    raise exception 'a new chat starts shown' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.conversations_check_insert() from public;

create trigger conversations_check_insert before insert on public.conversations
  for each row execute function private.conversations_check_insert();

-- A chat changes in two ways only: a new message moves its last-message time forward, and its person hides
-- it or brings it back. Hiding stamps the database's own time, so the 30 days can't be backdated; a chat
-- can be brought back only within them.
create function private.conversations_check_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id or new.company_id is distinct from old.company_id
     or new.user_id is distinct from old.user_id or new.title is distinct from old.title
     or new.created_at is distinct from old.created_at then
    raise exception 'a chat''s person, company, title and start never change' using errcode = '42501';
  end if;
  if new.last_message_at < old.last_message_at then
    raise exception 'a chat''s last-message time only moves forward' using errcode = '23514';
  end if;
  if new.last_message_at > clock_timestamp() then
    raise exception 'a chat''s last-message time is never in the future' using errcode = '23514';
  end if;
  if new.hidden_at is distinct from old.hidden_at then
    if not private.nova_acting_for(old.user_id) then
      raise exception 'only the person whose chat this is can delete it or bring it back'
        using errcode = '42501';
    end if;
    if not private.person_has_role(old.user_id, old.company_id, 'viewer') then
      raise exception 'only a member of the company can delete or bring back their chat'
        using errcode = '42501';
    end if;
    if old.hidden_at is null then
      new.hidden_at := clock_timestamp();
    elsif new.hidden_at is not null then
      raise exception 'a hidden chat is brought back by emptying hidden_at' using errcode = '23514';
    elsif old.hidden_at <= clock_timestamp() - interval '30 days' then
      raise exception 'a chat can be brought back only within 30 days of being deleted' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.conversations_check_update() from public;

create trigger conversations_check_update before update on public.conversations
  for each row execute function private.conversations_check_update();

-- A message goes into a shown chat, written for the chat's own person, and moves the chat's last-message
-- time forward.
create function private.conversation_messages_check_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_user uuid;
  v_hidden timestamptz;
begin
  -- FOR SHARE: a chat being hidden at this moment waits, so no message lands in a hidden chat.
  select c.user_id, c.hidden_at into v_user, v_hidden
    from public.conversations c
   where c.id = new.conversation_id and c.company_id = new.company_id
     for share;
  if not found then
    raise exception 'no such chat in this company' using errcode = '23503';
  end if;
  if not private.nova_acting_for(v_user) then
    raise exception 'the server acts for someone else than the person whose chat this is'
      using errcode = '42501';
  end if;
  if not private.person_has_role(v_user, new.company_id, 'viewer') then
    raise exception 'only a member of the company can talk to Nova about it' using errcode = '42501';
  end if;
  if v_hidden is not null then
    raise exception 'a deleted chat takes no new messages: bring it back first' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.conversation_messages_check_insert() from public;

create trigger conversation_messages_check_insert before insert on public.conversation_messages
  for each row execute function private.conversation_messages_check_insert();

create function private.conversation_messages_touch_chat()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.conversations c
     set last_message_at = greatest(c.last_message_at, new.created_at)
   where c.id = new.conversation_id and c.company_id = new.company_id;
  return new;
end;
$$;
revoke all on function private.conversation_messages_touch_chat() from public;

create trigger conversation_messages_touch_chat after insert on public.conversation_messages
  for each row execute function private.conversation_messages_touch_chat();

create function private.nova_usage_check_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.nova_acting_for(new.user_id) then
    raise exception 'the server acts for someone else than the person who asked' using errcode = '42501';
  end if;
  if not private.person_has_role(new.user_id, new.company_id, 'viewer') then
    raise exception 'only a member of the company can ask Nova about it' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.nova_usage_check_insert() from public;

create trigger nova_usage_check_insert before insert on public.nova_usage
  for each row execute function private.nova_usage_check_insert();

-- Once the answer is done, its cost and message are filled in. Nothing else changes, and a cost never
-- goes down (the month's spend can't be lowered after the fact).
create function private.nova_usage_check_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id or new.company_id is distinct from old.company_id
     or new.user_id is distinct from old.user_id or new.asked_at is distinct from old.asked_at
     or new.model is distinct from old.model then
    raise exception 'only a question''s cost and its answer are filled in later' using errcode = '42501';
  end if;
  if new.cost_micro_usd < old.cost_micro_usd then
    raise exception 'a question''s cost never goes down' using errcode = '23514';
  end if;
  if new.message_id is not null and new.message_id is distinct from old.message_id and not exists (
    select 1
      from public.conversation_messages m
      join public.conversations c on c.id = m.conversation_id and c.company_id = m.company_id
     where m.id = new.message_id and m.company_id = new.company_id and c.user_id = new.user_id
  ) then
    raise exception 'a question''s answer is a message in the same person''s chat' using errcode = '23503';
  end if;
  return new;
end;
$$;
revoke all on function private.nova_usage_check_update() from public;

create trigger nova_usage_check_update before update on public.nova_usage
  for each row execute function private.nova_usage_check_update();

-- ----- The audit log (S11.5.3) --------------------------------------------------------------------------

-- A chat started, deleted (hidden), brought back, or removed by the clean-up: who, which chat, when;
-- never its title or words (the row trigger copies only state fields, which these tables don't have).
-- A new message only moves the last-message time, so it is not an entry.
create trigger conversations_audit_insert_delete after insert or delete on public.conversations
  for each row execute function private.audit_row_change();
create trigger conversations_audit_hide after update of hidden_at on public.conversations
  for each row when (old.hidden_at is distinct from new.hidden_at)
  execute function private.audit_row_change();

-- ----- Who reads ----------------------------------------------------------------------------------------

-- A chat: its own person (hidden or not, while they are in the company), the company's owner and admins
-- (shown chats only), and StratiqAI staff during an open break-glass access.
create function private.can_read_conversation(p_company_id uuid, p_user_id uuid, p_hidden_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (p_user_id = (select auth.uid()) and private.is_member(p_company_id))
      or (p_hidden_at is null and private.has_role(p_company_id, 'admin'))
      or private.has_break_glass(p_company_id);
$$;
revoke all on function private.can_read_conversation(uuid, uuid, timestamptz) from public;
grant execute on function private.can_read_conversation(uuid, uuid, timestamptz) to authenticated, service_role;

do $$
declare
  t text;
begin
  foreach t in array array['conversations', 'conversation_messages', 'nova_usage'] loop
    execute format('alter table public.%I enable row level security', t);
    -- Supabase grants every role everything on a new table; take it all back, then give only what's needed.
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end;
$$;

-- The server: start a chat, move its last-message time, hide it or bring it back.
-- Times are the database's own: the server can't backdate a chat, a message or a question (that would
-- move a chat's 12 months, or drop a question out of the limits and the month's spend).
grant select, insert (id, company_id, user_id, title), update (last_message_at, hidden_at)
  on public.conversations to service_role;
-- Messages are only ever added.
grant select, insert (id, conversation_id, company_id, role, content, answer, fact_packs, run_ids)
  on public.conversation_messages to service_role;
-- A question is recorded when accepted; its cost and answer are filled in when done.
grant select, insert (id, company_id, user_id, model), update (cost_micro_usd, message_id)
  on public.nova_usage to service_role;

create policy conversations_select on public.conversations
  for select to authenticated
  using (private.can_read_conversation(company_id, user_id, hidden_at));

create policy conversation_messages_select on public.conversation_messages
  for select to authenticated
  using (
    exists (
      select 1
        from public.conversations c
       where c.id = conversation_messages.conversation_id
         and c.company_id = conversation_messages.company_id
         and private.can_read_conversation(c.company_id, c.user_id, c.hidden_at)
    )
  );

-- What was asked and what it cost: the person's own, the company's owner and admins, staff on break-glass.
create policy nova_usage_select on public.nova_usage
  for select to authenticated
  using (
    (user_id = (select auth.uid()) and private.is_member(company_id))
    or private.has_role(company_id, 'admin')
    or private.has_break_glass(company_id)
  );

-- ----- The clean-up (S11.5.3) ---------------------------------------------------------------------------

-- Removes chats deleted (hidden) more than 30 days ago, chats whose last message is more than 12 months old
-- (Arnav: "12 months"), and question records more than 12 months old. Each removed chat writes an audit
-- entry. `p_now` exists for the database tests; the server calls `purge_nova_data()` with the real time.
create function private.purge_nova_data_at(p_now timestamptz)
returns table (hidden_removed integer, expired_removed integer, usage_removed integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  with gone as (
    delete from public.conversations c
     where c.hidden_at is not null and c.hidden_at <= p_now - interval '30 days'
    returning 1
  ) select count(*)::integer into hidden_removed from gone;

  with gone as (
    delete from public.conversations c
     where c.last_message_at < p_now - interval '12 months'
    returning 1
  ) select count(*)::integer into expired_removed from gone;

  with gone as (
    delete from public.nova_usage u
     where u.asked_at < p_now - interval '12 months'
    returning 1
  ) select count(*)::integer into usage_removed from gone;

  return next;
end;
$$;
revoke all on function private.purge_nova_data_at(timestamptz) from public;

create function public.purge_nova_data()
returns table (hidden_removed integer, expired_removed integer, usage_removed integer)
language sql
security definer
set search_path = ''
as $$
  select * from private.purge_nova_data_at(now());
$$;
revoke all on function public.purge_nova_data() from public, anon, authenticated;
grant execute on function public.purge_nova_data() to service_role;

-- ----- The company's spend this month (S11.5.2) ------------------------------------------------------------

-- Added up in the database: a read returns at most 1,000 rows, so a busy month added up in code could come
-- out short and let the budget be passed. The server's own key only.
create function public.nova_spend_since(p_company_id uuid, p_from timestamptz)
returns bigint
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(u.cost_micro_usd), 0)::bigint
    from public.nova_usage u
   where u.company_id = p_company_id and u.asked_at >= p_from;
$$;
revoke all on function public.nova_spend_since(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.nova_spend_since(uuid, timestamptz) to service_role;
