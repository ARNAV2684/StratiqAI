-- S11.5.1–S11.5.3 · Nova's chats, what each question cost, and how long chats are kept (S11 Wave 2).
-- Arnav's choices (30 Nov 2026): a chat is read by "The person + owner/admins", staff "Only with
-- break-glass"; deleting is "Hidden, kept 30 days"; chats are kept "12 months". What this proves:
--   1. only the server's own key writes, for the chat's own person, in their own company;
--   2. a chat's person, company and title never change; its last message only moves forward;
--   3. only the person hides or brings back their chat; hiding stamps the database's time; after 30 days it
--      can't come back;
--   4. who reads: the person (hidden chats too), owners and admins (shown chats only), staff on break-glass;
--      no one else, and no other company;
--   5. a question's cost is filled in once and never goes down; hiding or removing a chat keeps it;
--   6. the clean-up removes chats hidden 30 days ago, chats and question records over 12 months old;
--   7. the audit log has each chat started, hidden, brought back and removed, never its words.
--
-- People: Acme's owner, admin, member and viewer; Globex's owner; one staff admin. The member talks to Nova.
begin;
select plan(46);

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

-- ----- 1, 2: the server writes, for the chat's own person -------------------------------------------------

set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';

select lives_ok(
  $$ insert into public.conversations (id, company_id, user_id, title)
     values ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a',
             'a0000000-0000-4000-8000-000000000003', 'How long is my runway?') $$,
  'rule 1: the server starts a chat for the member'
);

select lives_ok(
  $$ insert into public.conversation_messages (id, conversation_id, company_id, role, content)
     values ('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001',
             'c0000000-0000-4000-8000-00000000000a', 'user', 'How long is my runway?') $$,
  'rule 1: the question goes in'
);

select lives_ok(
  $$ insert into public.conversation_messages (id, conversation_id, company_id, role, content, answer, fact_packs, run_ids)
     values ('e0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001',
             'c0000000-0000-4000-8000-00000000000a', 'assistant', 'Cash runs out in November 2027.',
             '{"kind":"answer","sources":{"runIds":["run-1"]}}', '[{"id":"pack-1"}]', array['run-1']) $$,
  'rule 1: the answer goes in with its whole shape, its fact packs and its run IDs'
);

select ok(
  (select c.last_message_at >= m.created_at
     from public.conversations c, public.conversation_messages m
    where c.id = 'd0000000-0000-4000-8000-000000000001' and m.id = 'e0000000-0000-4000-8000-000000000002'),
  'rule 2: a new message moves the chat''s last-message time forward'
);

select throws_ok(
  $$ insert into public.conversation_messages (conversation_id, company_id, role, content)
     values ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'assistant', 'No sources') $$,
  '23514', null,
  'an answer can''t be saved without its shape, fact packs and run IDs'
);

select throws_ok(
  $$ insert into public.conversation_messages (conversation_id, company_id, role, content, answer)
     values ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'user', 'Hi', '{}') $$,
  '23514', null,
  'a question carries no answer columns'
);

select throws_ok(
  $$ insert into public.nova_usage (company_id, user_id, model, asked_at)
     values ('c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000003', 'claude-sonnet-5-5',
             now() - interval '40 days') $$,
  '42501', null,
  'rule 5: the server can''t backdate a question out of the limits and the month''s spend'
);

select throws_ok(
  $$ insert into public.conversation_messages (conversation_id, company_id, role, content, created_at)
     values ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'user', 'From the future',
             now() + interval '5 years') $$,
  '42501', null,
  'rule 2: nor date a message ahead, which would keep its chat from ever expiring'
);

set local request.headers = '{}';
select throws_ok(
  $$ insert into public.conversations (company_id, user_id, title)
     values ('c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000003', 'Nobody named') $$,
  '42501', null,
  'rule 1: the server''s key must always name the person it acts for'
);
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';

select throws_ok(
  $$ insert into public.conversations (company_id, user_id, title)
     values ('c0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-000000000001', 'Not my company') $$,
  '42501', null,
  'rule 1: the person on the chat must be the one the server acts for'
);

select throws_ok(
  $$ insert into public.conversations (company_id, user_id, title, hidden_at)
     values ('c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000003', 'Born hidden', now()) $$,
  '42501', null,
  'a new chat starts shown: when it was hidden is never the server''s to set'
);

select throws_ok(
  $$ update public.conversations set title = 'Renamed' where id = 'd0000000-0000-4000-8000-000000000001' $$,
  '42501', null,
  'rule 2: a chat''s title never changes'
);

select throws_ok(
  $$ update public.conversations set last_message_at = '2020-01-01'
      where id = 'd0000000-0000-4000-8000-000000000001' $$,
  '23514', null,
  'rule 2: a chat''s last-message time never moves back'
);

select throws_ok(
  $$ update public.conversation_messages set content = 'Edited' where id = 'e0000000-0000-4000-8000-000000000002' $$,
  '42501', null,
  'rule 2: a message is never changed'
);

select throws_ok(
  $$ delete from public.conversation_messages where id = 'e0000000-0000-4000-8000-000000000001' $$,
  '42501', null,
  'rule 2: the server''s key can''t delete a message (only the clean-up removes whole chats)'
);

select lives_ok(
  $$ insert into public.conversations (id, company_id, user_id, title)
     values ('d0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a',
             'a0000000-0000-4000-8000-000000000003', 'Why did burn go up?') $$,
  'the member starts a second chat'
);

-- ----- 5: what each question cost -----------------------------------------------------------------------

select lives_ok(
  $$ insert into public.nova_usage (id, company_id, user_id, model)
     values ('f0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a',
             'a0000000-0000-4000-8000-000000000003', 'claude-sonnet-5-5') $$,
  'rule 5: a question is recorded when accepted'
);

select lives_ok(
  $$ update public.nova_usage set cost_micro_usd = 41000, message_id = 'e0000000-0000-4000-8000-000000000002'
      where id = 'f0000000-0000-4000-8000-000000000001' $$,
  'rule 5: its cost and answer are filled in when done'
);

select throws_ok(
  $$ update public.nova_usage set cost_micro_usd = 100 where id = 'f0000000-0000-4000-8000-000000000001' $$,
  '23514', null,
  'rule 5: a cost never goes down, so the month''s spend can''t be lowered after the fact'
);

select throws_ok(
  $$ update public.nova_usage set asked_at = now() - interval '2 days'
      where id = 'f0000000-0000-4000-8000-000000000001' $$,
  '42501', null,
  'rule 5: when a question was asked never changes (the rate limit counts it)'
);

select is(
  public.nova_spend_since('c0000000-0000-4000-8000-00000000000a', now() - interval '1 day'),
  41000::bigint,
  'rule 5: the company''s spend is added up in the database'
);

-- ----- 3: deleting hides, only by the chat's person ------------------------------------------------------

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000004"}';

select throws_ok(
  $$ insert into public.conversation_messages (conversation_id, company_id, role, content)
     values ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'user', 'Sneaking in') $$,
  '42501', null,
  'rule 1: no one writes into someone else''s chat'
);

select throws_ok(
  $$ update public.conversations set hidden_at = now() where id = 'd0000000-0000-4000-8000-000000000001' $$,
  '42501', null,
  'rule 3: no one else deletes a person''s chat'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';

select lives_ok(
  $$ update public.conversations set hidden_at = '2000-01-01' where id = 'd0000000-0000-4000-8000-000000000001' $$,
  'rule 3: the member deletes (hides) their chat'
);

select ok(
  (select hidden_at > now() - interval '1 minute' from public.conversations
    where id = 'd0000000-0000-4000-8000-000000000001'),
  'rule 3: hiding stamps the database''s own time, so the 30 days can''t be backdated'
);

select throws_ok(
  $$ insert into public.conversation_messages (conversation_id, company_id, role, content)
     values ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'user', 'Still there?') $$,
  '23514', null,
  'rule 3: a deleted chat takes no new messages'
);

reset role;

-- ----- 4: who reads ---------------------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000003","role":"authenticated"}';

select results_eq(
  $$ select (select count(*)::int from public.conversations), (select count(*)::int from public.conversation_messages),
            (select count(*)::int from public.nova_usage) $$,
  $$ values (2, 2, 1) $$,
  'rule 4: the member reads both their chats, the hidden one too (to bring it back), its messages and their questions'
);

select throws_ok(
  $$ insert into public.conversations (company_id, user_id, title)
     values ('c0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000003', 'From the browser') $$,
  '42501', null,
  'rule 1: nobody signed in writes a chat directly: only the server does'
);

select throws_ok(
  $$ select * from public.purge_nova_data() $$,
  '42501', null,
  'only the server runs the clean-up'
);

set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}';

select results_eq(
  $$ select (select array_agg(id::text) from public.conversations), (select count(*)::int from public.conversation_messages),
            (select count(*)::int from public.nova_usage) $$,
  $$ values (array['d0000000-0000-4000-8000-000000000002'], 0, 1) $$,
  'rule 4: an admin reads the member''s shown chat, not the hidden one, and the company''s questions'
);

set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  (select count(*)::int from public.conversations),
  1,
  'rule 4: the owner reads the member''s shown chat'
);

set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000004","role":"authenticated"}';

select results_eq(
  $$ select (select count(*)::int from public.conversations), (select count(*)::int from public.conversation_messages),
            (select count(*)::int from public.nova_usage) $$,
  $$ values (0, 0, 0) $$,
  'rule 4: another person in the company (view-only) reads none of the member''s chats or questions'
);

set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select (select count(*)::int from public.conversations), (select count(*)::int from public.nova_usage) $$,
  $$ values (0, 0) $$,
  'rule 4: another company''s owner reads none of them'
);

set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  (select count(*)::int from public.conversations),
  0,
  'rule 4: staff read none without an open break-glass access'
);

reset role;
insert into public.break_glass_access (staff_user_id, company_id, reason, expires_at) values
  ('50000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a',
   'Support ticket about a wrong answer', now() + interval '1 hour');
set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select (select count(*)::int from public.conversations), (select count(*)::int from public.conversation_messages) $$,
  $$ values (2, 2) $$,
  'rule 4: staff read the company''s chats during an open break-glass access'
);

reset role;

-- ----- 3: bringing a chat back, within 30 days only --------------------------------------------------------

set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';

select lives_ok(
  $$ update public.conversations set hidden_at = null where id = 'd0000000-0000-4000-8000-000000000001' $$,
  'rule 3: the member brings their chat back'
);
select ok(
  (select hidden_at is null from public.conversations where id = 'd0000000-0000-4000-8000-000000000001'),
  'rule 3: it is shown again'
);
select lives_ok(
  $$ update public.conversations set hidden_at = now() where id = 'd0000000-0000-4000-8000-000000000001' $$,
  'and deletes it again'
);
reset role;

-- As the database owner: pretend that was 31 days ago, and add a chat and a question from 13 months ago.
alter table public.conversations disable trigger conversations_check_update;
update public.conversations set hidden_at = now() - interval '31 days'
 where id = 'd0000000-0000-4000-8000-000000000001';
alter table public.conversations enable trigger conversations_check_update;

insert into public.conversations (id, company_id, user_id, title, created_at, last_message_at)
values ('d0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000a',
        'a0000000-0000-4000-8000-000000000003', 'An old question',
        now() - interval '13 months', now() - interval '13 months');
insert into public.nova_usage (id, company_id, user_id, model, asked_at)
values ('f0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a',
        'a0000000-0000-4000-8000-000000000003', 'claude-sonnet-5-5', now() - interval '13 months');

set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
select throws_ok(
  $$ update public.conversations set hidden_at = null where id = 'd0000000-0000-4000-8000-000000000001' $$,
  '23514', null,
  'rule 3: after 30 days a deleted chat can''t be brought back'
);
reset role;

-- ----- 6: the clean-up ------------------------------------------------------------------------------------

set local request.headers = '{}';

select results_eq(
  $$ select * from private.purge_nova_data_at(now()) $$,
  $$ values (1, 1, 1) $$,
  'rule 6: it removes the chat hidden 31 days ago, the chat 13 months old and the question 13 months old'
);

select results_eq(
  $$ select array_agg(id::text) from public.conversations $$,
  $$ values (array['d0000000-0000-4000-8000-000000000002']) $$,
  'rule 6: the recent shown chat stays'
);

select is(
  (select count(*)::int from public.conversation_messages where conversation_id = 'd0000000-0000-4000-8000-000000000001'),
  0,
  'rule 6: a removed chat''s messages go with it'
);

select results_eq(
  $$ select cost_micro_usd, message_id from public.nova_usage where id = 'f0000000-0000-4000-8000-000000000001' $$,
  $$ values (41000::bigint, null::uuid) $$,
  'rule 5: the question''s cost stays after its chat is removed, so the month''s spend is unchanged'
);

-- ----- 7: the audit log -----------------------------------------------------------------------------------

select results_eq(
  $$ select action, actor_id, actor_type, details from public.audit_log
      where table_name = 'conversations' and row_id = 'd0000000-0000-4000-8000-000000000002' $$,
  $$ values ('conversations.insert'::text, 'a0000000-0000-4000-8000-000000000003'::uuid, 'service'::text, '{}'::jsonb) $$,
  'rule 7: a chat started writes an entry naming its person, with nothing of its words'
);

select results_eq(
  $$ select array_agg(action order by id) from public.audit_log
      where table_name = 'conversations' and row_id = 'd0000000-0000-4000-8000-000000000001' $$,
  $$ values (array['conversations.insert', 'conversations.update', 'conversations.update', 'conversations.update',
                   'conversations.update', 'conversations.delete']) $$,
  'rule 7: started, deleted, brought back, deleted again, (aged by the test), removed: each is an entry; messages add none'
);

select is_empty(
  $$ select id from public.audit_log
      where table_name in ('conversation_messages', 'nova_usage')
         or (table_name = 'conversations'
             and (details::text like '%runway%' or details::text like '%burn%' or details::text like '%old question%')) $$,
  'rule 7: no entry for each message or question, and no entry holds a chat''s title or words'
);

select * from finish();
rollback;
