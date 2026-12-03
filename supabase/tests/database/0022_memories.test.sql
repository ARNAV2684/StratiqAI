-- S12.1.2, S12.1.3, S12.3.2 · What Nova remembers (S12 chunk A, Wave 4). Arnav's choices (3 Dec 2026):
-- memories are seen by "Everyone who sees the numbers", changed by "Everyone except viewers"; a suggestion
-- is seen by "Only the person who chatted"; staff "Only with break-glass". What this proves:
--   1. only the server's own key writes; a person's act names them and needs owner, admin or member;
--   2. Nova's suggestions go only to people who can keep them, from their own chat; the system's memories
--      come from this company's decisions and chats; summaries carry no amounts; one memory per decision;
--   3. who reads: kept memories, everyone in the company and staff on break-glass; a suggestion, only its
--      person; no other company, no one signed out;
--   4. only its person keeps or turns down a suggestion; a kept memory is edited by owner, admin or member,
--      never sent back; new words empty the fingerprint;
--   5. forgetting empties the words, figures, quote and fingerprint, and a forgotten memory never comes back;
--   6. a memory is replaced only by a kept memory of the same company;
--   7. recall's meaning search returns kept, current memories only, closest first, and only the caller's
--      company;
--   8. the audit log has each step, never a memory's words.
--
-- People: Acme's owner, admin, member and viewer; Globex's owner; one staff admin. The member talks to Nova.
begin;
select plan(49);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('a0000000-0000-4000-8000-000000000002', 'admin@acme.test'),
  ('a0000000-0000-4000-8000-000000000003', 'member@acme.test'),
  ('a0000000-0000-4000-8000-000000000004', 'viewer@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test'),
  ('50000000-0000-4000-8000-000000000001', 'admin@staff.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a', 'admin'),
  ('a0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000a', 'member'),
  ('a0000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-00000000000a', 'viewer'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

insert into public.staff (user_id, role) values ('50000000-0000-4000-8000-000000000001', 'admin');

-- The member's chat and the owner's chat, each with one question; one decision in each company's history.
insert into public.conversations (id, company_id, user_id, title) values
  ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a',
   'a0000000-0000-4000-8000-000000000003', 'Can I afford to hire?'),
  ('d0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a',
   'a0000000-0000-4000-8000-000000000001', 'How long is my runway?');
insert into public.conversation_messages (id, conversation_id, company_id, role, content) values
  ('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001',
   'c0000000-0000-4000-8000-00000000000a', 'user', 'A senior engineer costs us about $12k a month.'),
  ('e0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000002',
   'c0000000-0000-4000-8000-00000000000a', 'user', 'How long is my runway?');
insert into public.decision_events (id, company_id, kind, actor_id, answer, subject_id) values
  ('f0000000-0000-4000-8000-00000000000a', 'c0000000-0000-4000-8000-00000000000a', 'bank_account_confirmed',
   'a0000000-0000-4000-8000-000000000001', true, 'qb:account:1'),
  ('f0000000-0000-4000-8000-00000000000b', 'c0000000-0000-4000-8000-00000000000b', 'bank_account_confirmed',
   'b0000000-0000-4000-8000-000000000001', true, 'qb:account:1');

-- ----- 1, 2: who writes -----------------------------------------------------------------------------------

set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';

select lives_ok(
  $$ insert into public.memories (id, company_id, kind, status, body, topic, stated, source_kind, author_kind,
                                  author_user_id, fingerprint)
     values ('10000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'plan', 'confirmed',
             'Hire two engineers in Q1', 'hiring', '{"dates":[{"label":"hire by","on":"2027-03-31"}]}',
             'memory_page', 'member', 'a0000000-0000-4000-8000-000000000003',
             ('[1' || repeat(',0', 383) || ']')::extensions.vector) $$,
  'rule 1: a member keeps a memory from the Memory page'
);

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, author_kind, author_user_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'plan', 'confirmed', 'Raise in March', 'memory_page',
             'member', 'a0000000-0000-4000-8000-000000000002') $$,
  '42501', null,
  'rule 1: the server can''t write as someone other than the person it names'
);

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, author_kind, author_user_id)
     values ('c0000000-0000-4000-8000-00000000000b', 'plan', 'confirmed', 'Raise in March', 'memory_page',
             'member', 'a0000000-0000-4000-8000-000000000003') $$,
  '42501', null,
  'rule 1: a member can''t add a memory to another company'
);

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, author_kind, author_user_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'plan', 'edited', 'Raise in March', 'memory_page',
             'member', 'a0000000-0000-4000-8000-000000000003') $$,
  '23514', null,
  'rule 1: a memory starts proposed or kept'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000004"}';
select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, author_kind, author_user_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'plan', 'confirmed', 'Raise in March', 'memory_page',
             'member', 'a0000000-0000-4000-8000-000000000004') $$,
  '42501', null,
  'rule 1: a viewer can''t keep memories ("Everyone except viewers")'
);

-- Nova and the system name no one.
set local request.headers = '{}';

select lives_ok(
  $$ insert into public.memories (id, company_id, kind, status, body, topic, stated, source_kind,
                                  source_conversation_id, source_message_id, source_quote, author_kind,
                                  chat_user_id, confidence)
     values ('10000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a', 'assumption',
             'proposed', 'A senior engineer costs about $12k a month', 'engineer cost',
             '{"amounts":[{"label":"senior engineer a month","cents":1200000,"currency":"USD"}]}', 'chat',
             'd0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001',
             'A senior engineer costs us about $12k a month.', 'nova', 'a0000000-0000-4000-8000-000000000003',
             0.80) $$,
  'rule 2: Nova suggests a memory from the member''s chat, with the sentence'
);

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, source_conversation_id,
                                  source_quote, author_kind, chat_user_id, confidence)
     values ('c0000000-0000-4000-8000-00000000000a', 'plan', 'proposed', 'Raise in March', 'chat',
             'd0000000-0000-4000-8000-000000000001', 'We raise in March.', 'nova',
             'a0000000-0000-4000-8000-000000000004', 0.70) $$,
  '42501', null,
  'rule 2: no suggestion goes to a viewer, who couldn''t keep it'
);

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, source_conversation_id,
                                  source_quote, author_kind, chat_user_id, confidence)
     values ('c0000000-0000-4000-8000-00000000000a', 'plan', 'proposed', 'Raise in March', 'chat',
             'd0000000-0000-4000-8000-000000000002', 'We raise in March.', 'nova',
             'a0000000-0000-4000-8000-000000000003', 0.70) $$,
  '23514', null,
  'rule 2: a suggestion comes from its person''s own chat'
);

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, source_conversation_id,
                                  source_quote, author_kind, chat_user_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'plan', 'proposed', 'Raise in March', 'chat',
             'd0000000-0000-4000-8000-000000000001', 'We raise in March.', 'nova',
             'a0000000-0000-4000-8000-000000000003') $$,
  '23514', null,
  'rule 2: Nova''s suggestion says how sure it is'
);

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, stated, source_kind, source_conversation_id,
                                  author_kind)
     values ('c0000000-0000-4000-8000-00000000000a', 'summary', 'confirmed', 'Talked about hiring',
             '{"amounts":[{"label":"runway","cents":100,"currency":"USD"}]}', 'chat_summary',
             'd0000000-0000-4000-8000-000000000001', 'system') $$,
  '23514', null,
  'rule 2: a chat summary carries no amounts'
);

select lives_ok(
  $$ insert into public.memories (id, company_id, kind, status, body, source_kind, source_conversation_id,
                                  author_kind, fingerprint)
     values ('10000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000a', 'summary',
             'confirmed', 'Talked about hiring two engineers versus a contractor', 'chat_summary',
             'd0000000-0000-4000-8000-000000000001', 'system',
             ('[0,1' || repeat(',0', 382) || ']')::extensions.vector) $$,
  'rule 2: the system keeps a chat''s summary'
);

select lives_ok(
  $$ insert into public.memories (id, company_id, kind, status, body, source_kind, source_event_id, author_kind)
     values ('10000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-00000000000a', 'decision',
             'confirmed', 'Confirmed the main checking account is a bank account', 'decision',
             'f0000000-0000-4000-8000-00000000000a', 'system') $$,
  'rule 2: a decision in the history becomes a memory on its own'
);

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, source_event_id, author_kind)
     values ('c0000000-0000-4000-8000-00000000000a', 'decision', 'confirmed', 'Again', 'decision',
             'f0000000-0000-4000-8000-00000000000a', 'system') $$,
  '23505', null,
  'rule 2: one memory per decision'
);

select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, source_event_id, author_kind)
     values ('c0000000-0000-4000-8000-00000000000a', 'decision', 'confirmed', 'Someone else''s', 'decision',
             'f0000000-0000-4000-8000-00000000000b', 'system') $$,
  '23514', null,
  'rule 2: a memory never comes from another company''s decision'
);

-- A Globex memory, for the replace and recall checks below.
set local request.headers = '{"x-sq-actor":"b0000000-0000-4000-8000-000000000001"}';
select lives_ok(
  $$ insert into public.memories (id, company_id, kind, status, body, source_kind, author_kind, author_user_id,
                                  fingerprint)
     values ('10000000-0000-4000-8000-00000000000b', 'c0000000-0000-4000-8000-00000000000b', 'context',
             'confirmed', 'We sell to hospitals', 'memory_page', 'member', 'b0000000-0000-4000-8000-000000000001',
             ('[1' || repeat(',0', 383) || ']')::extensions.vector) $$,
  'rule 1: Globex''s owner keeps a memory of Globex''s'
);

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok(
  $$ insert into public.memories (company_id, kind, status, body, source_kind, author_kind, author_user_id)
     values ('c0000000-0000-4000-8000-00000000000a', 'plan', 'confirmed', 'Raise in March', 'memory_page',
             'member', 'a0000000-0000-4000-8000-000000000003') $$,
  '42501', null,
  'rule 1: a signed-in person never writes a memory directly'
);

-- ----- 3: who reads ---------------------------------------------------------------------------------------

select is((select count(*)::int from public.memories), 4,
  'rule 3: the member sees the kept memories and their own suggestion');

set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.memories), 3,
  'rule 3: the owner sees the kept memories, not the member''s suggestion');

set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000004","role":"authenticated"}';
select is((select count(*)::int from public.memories), 3,
  'rule 3: a viewer sees the kept memories ("Everyone who sees the numbers")');

set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(
  (select count(*)::int from public.memories where company_id = 'c0000000-0000-4000-8000-00000000000a'), 0,
  'rule 3: another company sees none of Acme''s memories');

set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.memories), 0,
  'rule 3: staff see nothing without break-glass');

reset role;
insert into public.break_glass_access (staff_user_id, company_id, reason, expires_at) values
  ('50000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a',
   'Support ticket about a wrong memory', now() + interval '1 hour');
set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(
  (select array_agg(id order by id) from public.memories),
  array['10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003',
        '10000000-0000-4000-8000-000000000004']::uuid[],
  'rule 3: staff on break-glass see the kept memories, never a suggestion');

reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$ select count(*) from public.memories $$, '42501', null,
  'rule 3: no one signed out reads memories');

-- ----- 4: keep, edit ----------------------------------------------------------------------------------------

reset role;
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';
select throws_ok(
  $$ update public.memories set status = 'confirmed' where id = '10000000-0000-4000-8000-000000000002' $$,
  '42501', null,
  'rule 4: the owner can''t keep the member''s suggestion'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select throws_ok(
  $$ update public.memories set status = 'confirmed', body = 'A senior engineer costs about $13k a month'
      where id = '10000000-0000-4000-8000-000000000002' $$,
  '23514', null,
  'rule 4: a suggestion kept with changes is "edited"'
);

select lives_ok(
  $$ update public.memories set status = 'edited', body = 'A senior engineer costs about $13k a month'
      where id = '10000000-0000-4000-8000-000000000002' $$,
  'rule 4: the member keeps their suggestion, edited'
);

select is(
  (select status || ' ' || confirmed_by::text || ' ' || (edited_at is not null)::text
     from public.memories where id = '10000000-0000-4000-8000-000000000002'),
  'edited a0000000-0000-4000-8000-000000000003 true',
  'rule 4: the database records who kept it and when'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000004"}';
select throws_ok(
  $$ update public.memories set status = 'edited', body = 'Hire one engineer in Q1'
      where id = '10000000-0000-4000-8000-000000000001' $$,
  '42501', null,
  'rule 4: a viewer can''t edit a memory'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000002"}';
select lives_ok(
  $$ update public.memories set status = 'edited', body = 'Hire two engineers by March'
      where id = '10000000-0000-4000-8000-000000000001' $$,
  'rule 4: an admin edits a kept memory'
);

select is(
  (select (fingerprint is null)::text || ' ' || edited_by::text
     from public.memories where id = '10000000-0000-4000-8000-000000000001'),
  'true a0000000-0000-4000-8000-000000000002',
  'rule 4: new words empty the fingerprint, and the editor is recorded'
);

select throws_ok(
  $$ update public.memories set status = 'confirmed' where id = '10000000-0000-4000-8000-000000000001' $$,
  '23514', null,
  'rule 4: a kept memory is never sent back'
);

select throws_ok(
  $$ update public.memories set company_id = 'c0000000-0000-4000-8000-00000000000b'
      where id = '10000000-0000-4000-8000-000000000001' $$,
  '42501', null,
  'rule 4: a memory''s company never changes (the server may not even name the column)'
);

-- The system fills in the kept suggestion's fingerprint.
set local request.headers = '{}';
select lives_ok(
  $$ update public.memories set fingerprint = ('[1' || repeat(',0', 383) || ']')::extensions.vector
      where id = '10000000-0000-4000-8000-000000000002' $$,
  'rule 4: the system fills in a fingerprint'
);

select is(
  (select fingerprint::text from public.memories where id = '10000000-0000-4000-8000-000000000002'),
  ('[1' || repeat(',0', 383) || ']')::extensions.vector::text,
  'rule 4: a change to the fingerprint alone is kept (the words didn''t change, so it isn''t emptied)'
);

-- ----- 6: replaced ----------------------------------------------------------------------------------------

select throws_ok(
  $$ update public.memories set replaced_by_id = '10000000-0000-4000-8000-00000000000b', valid_to = current_date
      where id = '10000000-0000-4000-8000-000000000004' $$,
  '23514', null,
  'rule 6: a memory is never replaced by another company''s'
);

-- ----- 5: forget, and turn down ----------------------------------------------------------------------------

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000004"}';
select throws_ok(
  $$ update public.memories set status = 'forgotten' where id = '10000000-0000-4000-8000-000000000001' $$,
  '42501', null,
  'rule 5: a viewer can''t forget a memory'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select lives_ok(
  $$ update public.memories set status = 'forgotten' where id = '10000000-0000-4000-8000-000000000001' $$,
  'rule 5: a member forgets a memory'
);

select is(
  (select coalesce(body, '') || coalesce(topic, '') || coalesce(stated::text, '') || coalesce(source_quote, '')
          || (fingerprint is null)::text || ' ' || forgotten_by::text
     from public.memories where id = '10000000-0000-4000-8000-000000000001'),
  'true a0000000-0000-4000-8000-000000000003',
  'rule 5: forgetting empties the words, the figures, the quote and the fingerprint'
);

select throws_ok(
  $$ update public.memories set status = 'edited', body = 'Hire two engineers in Q1'
      where id = '10000000-0000-4000-8000-000000000001' $$,
  '23514', null,
  'rule 5: a forgotten memory never comes back'
);

set local request.headers = '{}';
select lives_ok(
  $$ insert into public.memories (id, company_id, kind, status, body, source_kind, source_conversation_id,
                                  source_quote, author_kind, chat_user_id, confidence, fingerprint)
     values ('10000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-00000000000a', 'plan', 'proposed',
             'Raise a seed round in March', 'chat', 'd0000000-0000-4000-8000-000000000001',
             'We raise in March.', 'nova', 'a0000000-0000-4000-8000-000000000003', 0.70,
             ('[1' || repeat(',0', 383) || ']')::extensions.vector) $$,
  'rule 2: another suggestion for the member'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';
select throws_ok(
  $$ delete from public.memories where id = '10000000-0000-4000-8000-000000000005' $$,
  '42501', null,
  'rule 4: the owner can''t turn down the member''s suggestion'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select throws_ok(
  $$ delete from public.memories where id = '10000000-0000-4000-8000-000000000003' $$,
  '42501', null,
  'rule 5: a kept memory is forgotten, never deleted'
);

-- ----- 7: recall's meaning search ----------------------------------------------------------------------------

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(
  (select array_agg(id order by similarity desc, id)
     from public.match_memories('c0000000-0000-4000-8000-00000000000a',
                                ('[1' || repeat(',0', 383) || ']')::extensions.vector)),
  array['10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003']::uuid[],
  'rule 7: recall finds the closest kept memory first, never a suggestion or a forgotten one'
);

select is(
  (select count(*)::int
     from public.match_memories('c0000000-0000-4000-8000-00000000000a',
                                ('[1' || repeat(',0', 383) || ']')::extensions.vector, array['plan'])),
  0,
  'rule 7: recall can ask for some kinds only'
);

set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(
  (select count(*)::int
     from public.match_memories('c0000000-0000-4000-8000-00000000000a',
                                ('[1' || repeat(',0', 383) || ']')::extensions.vector)),
  0,
  'rule 7: another company''s recall returns none of Acme''s memories'
);

-- Turned down: gone (back as the member, through the server).
reset role;
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';
select lives_ok(
  $$ delete from public.memories where id = '10000000-0000-4000-8000-000000000005' $$,
  'rule 4: the member turns down their suggestion'
);

-- ----- 8: the audit log ----------------------------------------------------------------------------------

reset role;
select is(
  (select array_agg(action order by id) from public.audit_log
    where table_name = 'memories' and row_id = '10000000-0000-4000-8000-000000000001'),
  array['memories.insert', 'memories.update', 'memories.update'],
  'rule 8: the audit log has the memory added, edited and forgotten'
);

select ok(
  (select details -> 'status' ->> 'to' from public.audit_log
    where table_name = 'memories' and row_id = '10000000-0000-4000-8000-000000000001'
    order by id desc limit 1) = 'forgotten',
  'rule 8: the audit log shows it was forgotten'
);

select ok(
  not exists (
    select 1 from public.audit_log
     where table_name = 'memories'
       and (details::text ilike '%engineer%' or details::text ilike '%seed%' or details::text ilike '%12k%')
  ),
  'rule 8: the audit log never holds a memory''s words'
);

select * from finish();
rollback;
