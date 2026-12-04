-- S12.4.2 · "Pause memory" (S12 chunk D, Wave 4). Arnav's choices (4 Dec 2026): pause stops "Both" (no new
-- memory caught, none used) for "The whole company"; anyone who can edit memories ("Everyone except
-- viewers") flips it. What this proves:
--   1. the table's locks: RLS on; anon nothing; people read only; the server reads, adds and changes, never
--      deletes; no new function is `security definer`, and both live in `private` (E69);
--   2. only the server writes, and only naming a member (or above) of the company: no named person, a viewer
--      or another company's person is refused, on insert, update and upsert alike; who and when come from
--      the database;
--   3. while paused, the database refuses every new memory (a person's, Nova's suggestion, a decision's, a
--      summary), with the `memory_paused` hint; existing memories still change (edit, forget); another
--      company isn't paused; resuming lets memories in again;
--   4. who reads the switch: the company's people (a viewer too), never another company;
--   5. the audit log has each pause and resume, naming the person; a change that isn't one adds nothing;
--   6. the switch goes with its company.
--
-- People: Acme's owner, member and viewer; Globex's owner.
begin;
select plan(32);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('a0000000-0000-4000-8000-000000000003', 'member@acme.test'),
  ('a0000000-0000-4000-8000-000000000004', 'viewer@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('a0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000a', 'member'),
  ('a0000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-00000000000a', 'viewer'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

-- The member's chat with one question, one decision, and one kept memory to change while paused.
insert into public.conversations (id, company_id, user_id, title) values
  ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a',
   'a0000000-0000-4000-8000-000000000003', 'Can I afford to hire?');
insert into public.conversation_messages (id, conversation_id, company_id, role, content) values
  ('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001',
   'c0000000-0000-4000-8000-00000000000a', 'user', 'We plan to hire two engineers in March.');
insert into public.decision_events (id, company_id, kind, actor_id, answer, subject_id) values
  ('f0000000-0000-4000-8000-00000000000a', 'c0000000-0000-4000-8000-00000000000a', 'bank_account_confirmed',
   'a0000000-0000-4000-8000-000000000001', true, 'qb:account:1');
insert into public.memories (id, company_id, kind, status, body, source_kind, author_kind, author_user_id)
  values ('10000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'context',
          'confirmed', 'We sell annual plans', 'memory_page', 'member', 'a0000000-0000-4000-8000-000000000001');

-- ----- 1: the table's locks -------------------------------------------------------------------------------

select ok(
  (select relrowsecurity from pg_class where oid = 'public.memory_settings'::regclass),
  'rule 1: row level security is on'
);

select ok(
  not has_table_privilege('anon', 'public.memory_settings', 'select, insert, update, delete'),
  'rule 1: anon has nothing'
);

select ok(
  has_table_privilege('authenticated', 'public.memory_settings', 'select')
    and not has_table_privilege('authenticated', 'public.memory_settings', 'insert, update, delete'),
  'rule 1: people only read'
);

select ok(
  has_table_privilege('service_role', 'public.memory_settings', 'select')
    and has_table_privilege('service_role', 'public.memory_settings', 'insert')
    and has_table_privilege('service_role', 'public.memory_settings', 'update')
    and not has_table_privilege('service_role', 'public.memory_settings', 'delete'),
  'rule 1: the server reads, adds and changes, never deletes'
);

select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where p.proname in ('memory_settings_check', 'memories_refuse_while_paused')
        and (p.prosecdef or n.nspname <> 'private') $$,
  'rule 1: no new function is security definer, and both live in private (E69)'
);

-- ----- 2: who flips it ------------------------------------------------------------------------------------

set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';

set local request.headers = '{}';
select throws_ok(
  $$ insert into public.memory_settings (company_id, paused) values ('c0000000-0000-4000-8000-00000000000a', true) $$,
  '42501', null,
  'rule 2: pausing without a named person is refused'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000004"}';
select throws_ok(
  $$ insert into public.memory_settings (company_id, paused) values ('c0000000-0000-4000-8000-00000000000a', true) $$,
  '42501', null,
  'rule 2: a viewer can''t pause memory ("Everyone except viewers")'
);

set local request.headers = '{"x-sq-actor":"b0000000-0000-4000-8000-000000000001"}';
select throws_ok(
  $$ insert into public.memory_settings (company_id, paused) values ('c0000000-0000-4000-8000-00000000000a', true) $$,
  '42501', null,
  'rule 2: another company''s owner can''t pause this company''s memory'
);

-- The member pauses, claiming someone else did it and at another time: the database writes who and when.
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select lives_ok(
  $$ insert into public.memory_settings (company_id, paused, changed_by, changed_at)
     values ('c0000000-0000-4000-8000-00000000000a', true, 'a0000000-0000-4000-8000-000000000001',
             '2020-01-01T00:00:00Z')
     on conflict (company_id) do update set paused = excluded.paused $$,
  'rule 2: a member pauses memory for the company'
);

select is(
  (select changed_by from public.memory_settings where company_id = 'c0000000-0000-4000-8000-00000000000a'),
  'a0000000-0000-4000-8000-000000000003'::uuid,
  'rule 2: who paused it is the named person, not what the request said'
);

select ok(
  (select changed_at > now() - interval '1 minute' from public.memory_settings
    where company_id = 'c0000000-0000-4000-8000-00000000000a'),
  'rule 2: when it was paused is the database''s own time'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000004"}';
select throws_ok(
  $$ update public.memory_settings set paused = false where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  '42501', null,
  'rule 2: a viewer can''t switch it back on'
);

select throws_ok(
  $$ insert into public.memory_settings (company_id, paused) values ('c0000000-0000-4000-8000-00000000000a', false)
     on conflict (company_id) do update set paused = excluded.paused $$,
  '42501', null,
  'rule 2: a viewer''s upsert on the existing switch is refused too (coordinator, 4 Dec 2026)'
);

set local request.headers = '{}';
select throws_ok(
  $$ update public.memory_settings set paused = false where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  '42501', null,
  'rule 2: switching it back on without a named person is refused'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select throws_ok(
  $$ update public.memory_settings set company_id = 'c0000000-0000-4000-8000-00000000000b'
      where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  null, null,
  'rule 2: the switch keeps its company'
);

-- ----- 3: while paused, nothing new is kept ---------------------------------------------------------------

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, author_kind, author_user_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'plan', 'confirmed', 'Raise in March', 'memory_page',
             'member', 'a0000000-0000-4000-8000-000000000003') $$,
  'P0001', 'memory is paused for this company',
  'rule 3: while paused, a person''s "remember that" is refused'
);

-- The app maps this hint to its fixed "Memory is paused" reply, never to the raw error (coordinator, 4 Dec).
create function pg_temp.hint_of(p_sql text) returns text language plpgsql as $f$
declare h text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics h = pg_exception_hint;
  return h;
end;
$f$;
select is(
  pg_temp.hint_of($$ insert into public.memories (company_id, kind, status, body, source_kind, author_kind, author_user_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'plan', 'confirmed', 'Raise in March', 'memory_page',
             'member', 'a0000000-0000-4000-8000-000000000003') $$),
  'memory_paused',
  'rule 3: the refusal carries the memory_paused hint'
);

set local request.headers = '{}';
select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, source_conversation_id,
                                  source_message_id, source_quote, author_kind, chat_user_id, confidence)
     values ('c0000000-0000-4000-8000-00000000000a', 'plan', 'proposed', 'Hire two engineers in March', 'chat',
             'd0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001',
             'We plan to hire two engineers in March.', 'nova', 'a0000000-0000-4000-8000-000000000003', 0.7) $$,
  'P0001', 'memory is paused for this company',
  'rule 3: while paused, Nova''s suggestion after a chat is refused'
);

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, source_event_id, author_kind)
     values ('c0000000-0000-4000-8000-00000000000a', 'decision', 'confirmed', 'Kept the main account',
             'decision', 'f0000000-0000-4000-8000-00000000000a', 'system') $$,
  'P0001', 'memory is paused for this company',
  'rule 3: while paused, a decision doesn''t become a memory'
);

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, source_conversation_id, author_kind)
     values ('c0000000-0000-4000-8000-00000000000a', 'summary', 'confirmed', 'Talked about hiring',
             'chat_summary', 'd0000000-0000-4000-8000-000000000001', 'system') $$,
  'P0001', 'memory is paused for this company',
  'rule 3: while paused, a chat summary isn''t kept'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select lives_ok(
  $$ update public.memories set status = 'edited', body = 'We sell annual plans to universities'
      where id = '10000000-0000-4000-8000-000000000001' $$,
  'rule 3: while paused, an existing memory can still be edited'
);

select lives_ok(
  $$ update public.memories set status = 'forgotten' where id = '10000000-0000-4000-8000-000000000001' $$,
  'rule 3: while paused, an existing memory can still be forgotten'
);

set local request.headers = '{"x-sq-actor":"b0000000-0000-4000-8000-000000000001"}';
select lives_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, author_kind, author_user_id)
     values ('c0000000-0000-4000-8000-00000000000b', 'plan', 'confirmed', 'Raise in March', 'memory_page',
             'member', 'b0000000-0000-4000-8000-000000000001') $$,
  'rule 3: another company isn''t paused'
);

-- ----- 4: who reads the switch ----------------------------------------------------------------------------

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000004","role":"authenticated"}';
select is(
  (select paused from public.memory_settings where company_id = 'c0000000-0000-4000-8000-00000000000a'),
  true,
  'rule 4: the company''s viewer sees memory is paused'
);

set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is_empty(
  $$ select 1 from public.memory_settings where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  'rule 4: another company never sees it'
);

set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ update public.memory_settings set paused = false where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  '42501', null,
  'rule 4: even the owner can''t flip it except through the server'
);

-- ----- 3 (cont.): resuming ---------------------------------------------------------------------------------

reset role;
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

select lives_ok(
  $$ update public.memory_settings set paused = false where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  'rule 3: the owner switches memory back on'
);

-- A change that isn't one (still on): no audit row (rule 5 below).
select lives_ok(
  $$ update public.memory_settings set paused = false where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  'rule 5: switching it on again when it''s on changes nothing'
);

select lives_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, author_kind, author_user_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'plan', 'confirmed', 'Raise in March', 'memory_page',
             'member', 'a0000000-0000-4000-8000-000000000001') $$,
  'rule 3: once back on, a new memory is kept'
);

-- ----- 5: the audit log -----------------------------------------------------------------------------------

reset role;
select is(
  (select array_agg(action order by id) from public.audit_log
    where table_name = 'memory_settings' and company_id = 'c0000000-0000-4000-8000-00000000000a'),
  array['memory_settings.insert', 'memory_settings.update'],
  'rule 5: the audit log has the pause and the resume, nothing else'
);

select is(
  (select array_agg(actor_id order by id) from public.audit_log
    where table_name = 'memory_settings' and company_id = 'c0000000-0000-4000-8000-00000000000a'),
  array['a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001']::uuid[],
  'rule 5: each names the person who did it'
);

-- ----- 6: the switch goes with its company ----------------------------------------------------------------

delete from public.companies where id = 'c0000000-0000-4000-8000-00000000000a';
select is_empty(
  $$ select 1 from public.memory_settings where company_id = 'c0000000-0000-4000-8000-00000000000a' $$,
  'rule 6: a deleted company''s switch goes with it'
);

select * from finish();
rollback;
