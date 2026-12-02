-- S11.4.5, S11.3.4 · What gets saved for review (S11 Wave 3, chunk J). Arnav, 2 Dec 2026: "You go with all
-- recommended options and build"; staff see a client's words "Only with break-glass" (30 Nov). The seam
-- "Blocked drafts are logged, their words only under break-glass", and "Feedback goes to its own answer" in
-- the database. What this proves:
--   1. feedback: only the server writes it, for the person who asked, on an answer in their own shown chat;
--      a second thumb changes it (one per answer); nothing else about it changes;
--   2. blocked drafts: only the server writes them, for the chat's own person; they are never changed;
--   3. who reads: the asker reads their own thumb; no one else in the company, no other company and no staff
--      member reads a note or a blocked draft, except staff under an open break-glass for that company;
--   4. the summary: the server's key only (`nova_review_server_only`, the 20 Nov advisor rule), for a named
--      staff member: admin and support staff get every row without its words; sales staff and founders get
--      nothing; no signed-in or signed-out caller reaches it; `words_open` only with that person's open
--      break-glass;
--   5. both go with their chat;
--   6. the audit log has each row added, changed and removed, never its words.
--
-- People: Acme's owner, admin and member; Globex's owner; staff admin, support and sales. The member asks.
begin;
select plan(40);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test'),
  ('a0000000-0000-4000-8000-000000000002', 'admin@acme.test'),
  ('a0000000-0000-4000-8000-000000000003', 'member@acme.test'),
  ('b0000000-0000-4000-8000-000000000001', 'owner@globex.test'),
  ('50000000-0000-4000-8000-000000000001', 'admin@staff.test'),
  ('50000000-0000-4000-8000-000000000002', 'support@staff.test'),
  ('50000000-0000-4000-8000-000000000003', 'sales@staff.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme'),
  ('c0000000-0000-4000-8000-00000000000b', 'Globex');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner'),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a', 'admin'),
  ('a0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000a', 'member'),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'owner');

insert into public.staff (user_id, role) values
  ('50000000-0000-4000-8000-000000000001', 'admin'),
  ('50000000-0000-4000-8000-000000000002', 'support'),
  ('50000000-0000-4000-8000-000000000003', 'sales');

-- As the database owner: the member's two chats, each with a question and an answer; the owner's own chat.
insert into public.conversations (id, company_id, user_id, title) values
  ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a',
   'a0000000-0000-4000-8000-000000000003', 'How long is my runway?'),
  ('d0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000a',
   'a0000000-0000-4000-8000-000000000003', 'Why did burn go up?'),
  ('d0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000a',
   'a0000000-0000-4000-8000-000000000001', 'What is our MRR?');
insert into public.conversation_messages (id, conversation_id, company_id, role, content, answer, fact_packs, run_ids) values
  ('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001',
   'c0000000-0000-4000-8000-00000000000a', 'user', 'How long is my runway?', null, null, null),
  ('e0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001',
   'c0000000-0000-4000-8000-00000000000a', 'assistant', 'Cash runs out in November 2027.', '{}', '[]', '{}'),
  ('e0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000002',
   'c0000000-0000-4000-8000-00000000000a', 'assistant', 'Burn went up by a little.', '{}', '[]', '{}'),
  ('e0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000003',
   'c0000000-0000-4000-8000-00000000000a', 'assistant', 'MRR is steady.', '{}', '[]', '{}');

-- ----- 1: feedback, written by the server for the person who asked --------------------------------------

set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';

select lives_ok(
  $$ insert into public.nova_answer_feedback (id, company_id, message_id, user_id, rating, note)
     values ('f1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a',
             'e0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003', 'down',
             'The runway looks too long') $$,
  'rule 1: the server saves the member''s thumb and note on their answer'
);

select lives_ok(
  $$ update public.nova_answer_feedback set rating = 'up', note = null
      where message_id = 'e0000000-0000-4000-8000-000000000002' $$,
  'rule 1: a second thumb changes it'
);

select results_eq(
  $$ select rating, note, updated_at >= created_at from public.nova_answer_feedback
      where message_id = 'e0000000-0000-4000-8000-000000000002' $$,
  $$ values ('up'::text, null::text, true) $$,
  'rule 1: the last thumb counts, stamped with the database''s own time'
);

select throws_ok(
  $$ insert into public.nova_answer_feedback (company_id, message_id, user_id, rating)
     values ('c0000000-0000-4000-8000-00000000000a', 'e0000000-0000-4000-8000-000000000002',
             'a0000000-0000-4000-8000-000000000003', 'down') $$,
  '23505', null,
  'rule 1: one feedback row per answer'
);

select throws_ok(
  $$ insert into public.nova_answer_feedback (company_id, message_id, user_id, rating)
     values ('c0000000-0000-4000-8000-00000000000a', 'e0000000-0000-4000-8000-000000000001',
             'a0000000-0000-4000-8000-000000000003', 'up') $$,
  '23503', null,
  'rule 1: a question isn''t an answer, so it can''t be rated'
);

select throws_ok(
  $$ insert into public.nova_answer_feedback (company_id, message_id, user_id, rating)
     values ('c0000000-0000-4000-8000-00000000000a', 'e0000000-0000-4000-8000-000000000004',
             'a0000000-0000-4000-8000-000000000003', 'up') $$,
  '42501', null,
  'rule 1: no one rates an answer in someone else''s chat'
);

select throws_ok(
  $$ insert into public.nova_answer_feedback (company_id, message_id, user_id, rating, note)
     values ('c0000000-0000-4000-8000-00000000000a', 'e0000000-0000-4000-8000-000000000003',
             'a0000000-0000-4000-8000-000000000003', 'up', repeat('x', 501)) $$,
  '23514', null,
  'rule 1: a note is at most 500 characters'
);

select throws_ok(
  $$ update public.nova_answer_feedback set user_id = 'a0000000-0000-4000-8000-000000000001'
      where message_id = 'e0000000-0000-4000-8000-000000000002' $$,
  '42501', null,
  'rule 1: who gave a thumb, and on which answer, never changes'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

select throws_ok(
  $$ insert into public.nova_answer_feedback (company_id, message_id, user_id, rating)
     values ('c0000000-0000-4000-8000-00000000000a', 'e0000000-0000-4000-8000-000000000003',
             'a0000000-0000-4000-8000-000000000003', 'down') $$,
  '42501', null,
  'rule 1: the server can''t rate an answer for someone other than the person it acts for'
);

set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000003"}';

-- ----- 2: blocked drafts, written by the server ----------------------------------------------------------

select lives_ok(
  $$ insert into public.nova_checker_failures
       (id, company_id, conversation_id, question, draft, failures, attempt, model, prompt_version)
     values ('f2000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a',
             'd0000000-0000-4000-8000-000000000001', 'How long is my runway?',
             'Cash runs out in March 2031, about 52 months.',
             '[{"text":"March 2031","reason":"no_match"},{"text":"52 months","reason":"no_match"}]',
             1, 'claude-sonnet-5-5', 'nova.v3') $$,
  'rule 2: the server logs a blocked draft with its question, the numbers that failed, attempt, model and prompt'
);

select is(
  (select failed_count from public.nova_checker_failures where id = 'f2000000-0000-4000-8000-000000000001'),
  2,
  'rule 2: how many numbers failed is counted by the database'
);

select throws_ok(
  $$ insert into public.nova_checker_failures
       (company_id, conversation_id, question, draft, failures, attempt, model, prompt_version)
     values ('c0000000-0000-4000-8000-00000000000a', 'd0000000-0000-4000-8000-000000000003', 'What is our MRR?',
             'MRR is $1.', '[]', 1, 'claude-sonnet-5-5', 'nova.v3') $$,
  '42501', null,
  'rule 2: the server logs a blocked draft only for the chat''s own person'
);

select throws_ok(
  $$ update public.nova_checker_failures set draft = 'Something else'
      where id = 'f2000000-0000-4000-8000-000000000001' $$,
  '42501', null,
  'rule 2: a blocked draft is never changed'
);

-- The second chat is deleted (hidden): its answers can't be rated until it is brought back.
update public.conversations set hidden_at = now() where id = 'd0000000-0000-4000-8000-000000000002';

select throws_ok(
  $$ insert into public.nova_answer_feedback (company_id, message_id, user_id, rating)
     values ('c0000000-0000-4000-8000-00000000000a', 'e0000000-0000-4000-8000-000000000003',
             'a0000000-0000-4000-8000-000000000003', 'up') $$,
  '23514', null,
  'rule 1: a deleted chat''s answers can''t be rated'
);

reset role;

-- ----- 3: who reads ---------------------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000003","role":"authenticated"}';

select results_eq(
  $$ select (select count(*)::int from public.nova_answer_feedback), (select count(*)::int from public.nova_checker_failures) $$,
  $$ values (1, 0) $$,
  'rule 3: the member reads their own thumb, and none of the drafts that were blocked from them'
);

select throws_ok(
  $$ insert into public.nova_answer_feedback (company_id, message_id, user_id, rating)
     values ('c0000000-0000-4000-8000-00000000000a', 'e0000000-0000-4000-8000-000000000003',
             'a0000000-0000-4000-8000-000000000003', 'up') $$,
  '42501', null,
  'rule 1: nobody signed in writes feedback directly: only the server does'
);

select throws_ok(
  $$ insert into public.nova_checker_failures
       (company_id, conversation_id, question, draft, failures, attempt, model, prompt_version)
     values ('c0000000-0000-4000-8000-00000000000a', 'd0000000-0000-4000-8000-000000000001', 'Q', 'D', '[]', 1, 'm', 'p') $$,
  '42501', null,
  'rule 2: nobody signed in writes a blocked draft'
);

select throws_ok(
  $$ select * from public.nova_review_blocked('50000000-0000-4000-8000-000000000001') $$,
  '42501', null,
  'rule 4: a founder can''t call the staff summary, even naming a staff member'
);

set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select (select count(*)::int from public.nova_answer_feedback), (select count(*)::int from public.nova_checker_failures) $$,
  $$ values (0, 0) $$,
  'rule 3: the company''s owner reads neither the member''s thumb nor the blocked draft'
);

set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select (select count(*)::int from public.nova_answer_feedback), (select count(*)::int from public.nova_checker_failures) $$,
  $$ values (0, 0) $$,
  'rule 3: another company reads none of them'
);

-- ----- 4: the staff summary, without words ---------------------------------------------------------------

set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select (select count(*)::int from public.nova_answer_feedback), (select count(*)::int from public.nova_checker_failures) $$,
  $$ values (0, 0) $$,
  'rule 3: a staff admin reads no note and no draft without an open break-glass access'
);

-- Since `nova_review_server_only` (the 20 Nov advisor rule): no signed-in person calls the summary, staff
-- included. The server calls it with its own key, after checking the session, and names the staff member.
select throws_ok(
  $$ select * from public.nova_review_feedback('50000000-0000-4000-8000-000000000001') $$,
  '42501', null,
  'rule 4: a staff admin signed in can''t call the summary directly either: only the server''s key can'
);

reset role;
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';

select results_eq(
  $$ select company_name, attempt, failed_count, model, prompt_version, words_open
       from public.nova_review_blocked('50000000-0000-4000-8000-000000000001') $$,
  $$ values ('Acme'::text, 1::smallint, 2, 'claude-sonnet-5-5'::text, 'nova.v3'::text, false) $$,
  'rule 4: for a staff admin, the server lists the blocked draft: which company, the attempt, how many failed; no words'
);

select results_eq(
  $$ select company_name, rating, has_note, words_open
       from public.nova_review_feedback('50000000-0000-4000-8000-000000000001') $$,
  $$ values ('Acme'::text, 'up'::text, false, false) $$,
  'rule 4: and the feedback: up or down, whether there is a note; no words'
);

select is(
  (select count(*)::int from public.nova_review_blocked('50000000-0000-4000-8000-000000000002')),
  1,
  'rule 4: for support staff too'
);

select results_eq(
  $$ select (select count(*)::int from public.nova_review_blocked('50000000-0000-4000-8000-000000000003')),
            (select count(*)::int from public.nova_review_feedback('50000000-0000-4000-8000-000000000003')) $$,
  $$ values (0, 0) $$,
  'rule 4: sales staff get nothing'
);

select results_eq(
  $$ select (select count(*)::int from public.nova_review_blocked('a0000000-0000-4000-8000-000000000003')),
            (select count(*)::int from public.nova_review_feedback('a0000000-0000-4000-8000-000000000003')) $$,
  $$ values (0, 0) $$,
  'rule 4: a founder''s id gets nothing'
);

reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select throws_ok(
  $$ select * from public.nova_review_blocked('50000000-0000-4000-8000-000000000001') $$,
  '42501', null,
  'rule 4: nobody signed out reaches the summary'
);

reset role;

-- Under an open break-glass for Acme, the staff admin reads the words.
insert into public.break_glass_access (staff_user_id, company_id, reason, expires_at) values
  ('50000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a',
   'Support ticket about a wrong answer', now() + interval '1 hour');
set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$ select question, draft, failures -> 0 ->> 'text' from public.nova_checker_failures $$,
  $$ values ('How long is my runway?'::text, 'Cash runs out in March 2031, about 52 months.'::text, 'March 2031'::text) $$,
  'rule 3: under an open break-glass, staff read the question, the draft and the numbers that failed'
);

reset role;
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';

select is(
  (select bool_and(words_open) from public.nova_review_blocked('50000000-0000-4000-8000-000000000001')),
  true,
  'rule 4: for the staff admin holding it, the summary says the words can be read'
);

select is(
  (select bool_or(words_open) from public.nova_review_feedback('50000000-0000-4000-8000-000000000002')),
  false,
  'rule 4: for support staff without a break-glass of their own, it doesn''t'
);

reset role;

-- ----- 6: the audit log -----------------------------------------------------------------------------------

select results_eq(
  $$ select array_agg(action order by id) from public.audit_log where table_name = 'nova_answer_feedback' $$,
  $$ values (array['nova_answer_feedback.insert', 'nova_answer_feedback.update']) $$,
  'rule 6: a thumb given and changed: each is an entry'
);

select results_eq(
  $$ select details from public.audit_log
      where table_name = 'nova_answer_feedback' and action = 'nova_answer_feedback.update' $$,
  $$ values ('{"changed":["note","rating"]}'::jsonb) $$,
  'rule 6: a change names the fields, not their words'
);

select is(
  (select count(*)::int from public.audit_log where table_name = 'nova_checker_failures'),
  1,
  'rule 6: a blocked draft logged is an entry'
);

select is_empty(
  $$ select id from public.audit_log
      where table_name in ('nova_answer_feedback', 'nova_checker_failures')
        and (details::text like '%runway%' or details::text like '%2031%' or details::text like '%months%') $$,
  'rule 6: no entry holds a note, a question, a draft or a number'
);

-- ----- 5: both go with their chat -------------------------------------------------------------------------

delete from public.conversations where id = 'd0000000-0000-4000-8000-000000000001';

select results_eq(
  $$ select (select count(*)::int from public.nova_answer_feedback), (select count(*)::int from public.nova_checker_failures) $$,
  $$ values (0, 0) $$,
  'rule 5: a removed chat takes its feedback and its blocked drafts with it'
);

select results_eq(
  $$ select array_agg(action order by action) from public.audit_log
      where table_name in ('nova_answer_feedback', 'nova_checker_failures') and action like '%.delete' $$,
  $$ values (array['nova_answer_feedback.delete', 'nova_checker_failures.delete']) $$,
  'rule 6: and each removal is an entry'
);

-- ----- 5: the existing clean-up, and a removed answer -----------------------------------------------------

-- As the database owner (no x-sq-actor): two more of the member's chats, with thumbs and blocked drafts.
set local request.headers = '{}';
insert into public.conversations (id, company_id, user_id, title) values
  ('d0000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-00000000000a',
   'a0000000-0000-4000-8000-000000000003', 'What did we spend on?'),
  ('d0000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-00000000000a',
   'a0000000-0000-4000-8000-000000000003', 'An old question');
insert into public.conversation_messages (id, conversation_id, company_id, role, content, answer, fact_packs, run_ids) values
  ('e0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000004',
   'c0000000-0000-4000-8000-00000000000a', 'assistant', 'Mostly payroll.', '{}', '[]', '{}'),
  ('e0000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000004',
   'c0000000-0000-4000-8000-00000000000a', 'assistant', 'Then rent.', '{}', '[]', '{}'),
  ('e0000000-0000-4000-8000-000000000007', 'd0000000-0000-4000-8000-000000000005',
   'c0000000-0000-4000-8000-00000000000a', 'assistant', 'Cash was steady.', '{}', '[]', '{}');
insert into public.nova_answer_feedback (company_id, message_id, user_id, rating)
select 'c0000000-0000-4000-8000-00000000000a', m, 'a0000000-0000-4000-8000-000000000003', 'up'
  from unnest(array['e0000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000006',
                    'e0000000-0000-4000-8000-000000000007']::uuid[]) as m;
insert into public.nova_checker_failures
  (company_id, conversation_id, question, draft, failures, attempt, model, prompt_version)
select 'c0000000-0000-4000-8000-00000000000a', c, 'A question', 'A draft', '[]', 1, 'claude-sonnet-5-5', 'nova.v3'
  from unnest(array['d0000000-0000-4000-8000-000000000004',
                    'd0000000-0000-4000-8000-000000000005']::uuid[]) as c;

delete from public.conversation_messages where id = 'e0000000-0000-4000-8000-000000000005';

select results_eq(
  $$ select array_agg(message_id::text order by message_id) from public.nova_answer_feedback $$,
  $$ values (array['e0000000-0000-4000-8000-000000000006', 'e0000000-0000-4000-8000-000000000007']) $$,
  'rule 5: a removed answer takes its thumb with it'
);

-- Pretend one chat was deleted 31 days ago and the other's last message was 13 months ago (as in 0020).
alter table public.conversations disable trigger conversations_check_update;
update public.conversations set hidden_at = now() - interval '31 days'
 where id = 'd0000000-0000-4000-8000-000000000004';
update public.conversations set created_at = now() - interval '13 months', last_message_at = now() - interval '13 months'
 where id = 'd0000000-0000-4000-8000-000000000005';
alter table public.conversations enable trigger conversations_check_update;

select results_eq(
  $$ select * from private.purge_nova_data_at(now()) $$,
  $$ values (1, 1, 0) $$,
  'rule 5: the existing clean-up removes the chat deleted 31 days ago and the chat 13 months old'
);

select results_eq(
  $$ select (select count(*)::int from public.nova_answer_feedback), (select count(*)::int from public.nova_checker_failures) $$,
  $$ values (0, 0) $$,
  'rule 5: and with them their thumbs and blocked drafts, on both paths'
);

select * from finish();
rollback;
