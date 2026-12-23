# Something went wrong: the incident steps

Use this page when someone may have seen, taken, changed or destroyed data they shouldn't have, or could. A lost laptop, a leaked key, a client who sees another company's numbers, a login someone else is using, a supplier who writes that they were broken into. **You don't need proof to start.** Starting for nothing costs an hour; waiting for proof can cost a client. Security sprint SEC5.D. Some incidents announce themselves by email: [alerts.md](alerts.md).

The names, phone numbers and email addresses are in the **private contacts sheet** (kept by Arnav, never in this public repo). So is the incident record. Never write about an open incident in a GitHub issue, a pull request or a commit message: this repo is public.

## Who does what

One person can hold more than one role, but always say out loud who holds each.

| Role               | Does                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------- |
| **Incident owner** | Is called first, day or night. Decides: what to switch off, who is told, when it is over |
| **Technical lead** | Cuts the access, keeps the evidence, finds out what was touched                          |
| **Client contact** | Calls the owners of the companies affected. Nobody else talks to clients about it        |
| **Lawyer**         | Says which authorities must be told, and checks what we write                            |

Whoever notices it calls the incident owner by phone. No answer in 10 minutes: call the next name on the sheet. **Anyone on the team may cut access (step 2) without waiting for permission.** It can all be undone.

## 1. The first hour

| Minutes  | Do                                                                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 to 10  | Call the incident owner. Open a line in the record: a number (`I-1`, `I-2` …), the time you noticed, what you saw, who told you. **The clocks in step 4 start now** |
| 10 to 30 | Cut the access (step 2). Take screenshots first if it takes seconds; never let evidence delay the cut                                                               |
| 30 to 45 | Save the evidence (step 3), before logs expire                                                                                                                      |
| 45 to 60 | Answer three questions, even with "not known yet": whose data, what data, is it still going on? The incident owner decides who is told and when (step 4)            |

Write down each thing you do and its time, as you do it. Don't delete anything, don't rebuild anything, and don't contact the person you suspect.

## 2. Cut the access

| What happened                                                          | Do                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Someone else is using a client's login**                             | Lock that person out (below)                                                                                                                                                                                                                                                                                       |
| **Someone on our team: a login, a lost laptop, a bad leaver**          | Lock that person out (below). Remove them from GitHub, Vercel, Supabase and every other service in [access.md](access.md). Then replace every key their laptop held ([rotate-keys.md](rotate-keys.md))                                                                                                             |
| **A key leaked**                                                       | [rotate-keys.md](rotate-keys.md), "Someone is using it now"                                                                                                                                                                                                                                                        |
| **QuickBooks or Stripe access was taken**                              | Reset the Intuit secret and roll the Stripe App key ([rotate-keys.md](rotate-keys.md)): a stolen connection can't be renewed without them. What was already open can last up to an hour, so also ask each owner to press **Disconnect**. A Stripe key an owner gave us by hand: only they can delete it, in Stripe |
| **One company sees another's data, or you can't tell how far it goes** | Stop the app, then sign everyone out (both below)                                                                                                                                                                                                                                                                  |
| **It began with a new release**                                        | Go back to the last good one ([deploy.md](deploy.md), "Rolling back")                                                                                                                                                                                                                                              |
| **A supplier was broken into**                                         | Replace the key we use there. Ask them in writing: was our data in it, which, and since when                                                                                                                                                                                                                       |

The SQL below is run in the Supabase dashboard's **SQL editor**. Replace each `<...>` first. CI runs these blocks on made-up people (`supabase/tests/database/0034_incident_steps.test.sql`), so change them there and here together.

### Lock one person out

It blocks their sign-in, ends every sign-in they have, takes them out of every company and off our team, and closes any client's numbers they had open. A page they still have open shows nothing at its next click. The companies and roles they had are kept in the audit log, so it can be undone.

<!-- sql:lock -->

```sql
do $$
declare
  v_person uuid := '<their user id>';
  v_email text := '<their email>';
  v_incident text := '<incident number>';
  v_companies jsonb;
  v_team text;
begin
  if not exists (select 1 from public.profiles where id = v_person and lower(email) = lower(v_email)) then
    raise exception 'No person has this id and this email together. Nothing was changed.';
  end if;
  if exists (select 1 from auth.users where id = v_person and banned_until > now()) then
    raise exception 'This person is already locked out. Nothing was changed.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('company', company_id, 'role', role)), '[]') into v_companies
    from public.memberships where user_id = v_person;
  select role into v_team from public.staff where user_id = v_person and active;
  perform public.audit_event('auth.locked_out', 'profiles', v_person::text, null,
    jsonb_build_object('incident', v_incident, 'companies', v_companies, 'team', v_team));
  update auth.users set banned_until = now() + interval '100 years' where id = v_person;
  perform public.end_sign_ins(v_person);
  update public.break_glass_access set closed_at = now()
   where staff_user_id = v_person and closed_at is null and expires_at > now();
  update public.staff set active = false where user_id = v_person;
  delete from public.memberships where user_id = v_person;
end;
$$
```

Then look for a second way in: an invite they sent, or a login they share.

```sql
select i.email, c.name as company, i.role, i.status, i.created_at
  from public.invites i join public.companies c on c.id = i.company_id
 where i.invited_by = '<their user id>' order by i.created_at desc;
```

If the company's only owner is locked out, call them on a number you had before, and tell them why.

### Stop the app

Vercel → the project → **Settings → General → Pause Project**. Visitors get an error page within minutes, and background jobs stop too, because they run through the app. **Resume Project**, in the same place, brings it back.

Pausing the app does not close the database to somebody who holds a key or a sign-in. So do the next block as well, and replace the key.

### Sign everyone out

It ends every sign-in, clients and team, and closes every client's numbers our team had open. People sign in again when the app is back.

<!-- sql:everyone -->

```sql
do $$
declare
  v_incident text := '<incident number>';
  v_ended integer;
  v_closed integer;
begin
  delete from auth.sessions;
  get diagnostics v_ended = row_count;
  update public.break_glass_access set closed_at = now() where closed_at is null and expires_at > now();
  get diagnostics v_closed = row_count;
  perform public.audit_event('auth.everyone_signed_out', null, null, null,
    jsonb_build_object('incident', v_incident, 'sign_ins', v_ended, 'break_glass', v_closed));
end;
$$
```

Then replace the key that signs sign-ins, so that a copied sign-in stops too instead of running out within the hour: [rotate-keys.md](rotate-keys.md), "The key that signs sign-ins".

### Let someone back in

Only when the incident owner says so, and after they have a new password and, if their phone was involved, a new phone ([lost-phone.md](lost-phone.md)). This gives them back the companies and roles they had when they were locked out.

<!-- sql:unlock -->

```sql
do $$
declare
  v_person uuid := '<their user id>';
  v_incident text := '<incident number>';
  v_lock jsonb;
begin
  select details into v_lock from public.audit_log
   where action = 'auth.locked_out' and row_id = v_person::text and details ->> 'incident' = v_incident
   order by id desc limit 1;
  if v_lock is null or not exists (select 1 from auth.users where id = v_person and banned_until > now()) then
    raise exception 'This person is not locked out under this incident. Nothing was changed.';
  end if;
  insert into public.memberships (user_id, company_id, role)
    select v_person, (c ->> 'company')::uuid, c ->> 'role'
      from jsonb_array_elements(v_lock -> 'companies') c
      join public.companies k on k.id = (c ->> 'company')::uuid
    on conflict (user_id, company_id) do nothing;
  update public.staff set active = true where user_id = v_person and v_lock ->> 'team' is not null;
  update auth.users set banned_until = null where id = v_person;
  perform public.audit_event('auth.let_back_in', 'profiles', v_person::text, null,
    jsonb_build_object('incident', v_incident));
end;
$$
```

## 3. Keep the evidence and find out what was touched

1. **Save the logs first; they expire within days.** Vercel → Logs, Supabase → Logs (API, Auth, Postgres), and the audit log. Export them for the time in question into the private record.
2. What one person did, from the audit log (it keeps changes, sign-in events and each time our team opened a client's numbers; for what was only read, use the Supabase and Vercel logs):

<!-- sql:trace -->

```sql
select occurred_at, action, table_name, row_id, company_id, details, ip, user_agent
  from public.audit_log
 where (actor_id = '<their user id>' or row_id = '<their user id>')
   and occurred_at > now() - interval '30 days'
 order by occurred_at, id
```

3. For one company, change the `where` to `company_id = '<company id>'`.
4. Write down for each company affected: which kinds of data, from when to when, and how sure you are.
5. If data was changed or destroyed, don't repair it by hand: [restore.md](restore.md).

## 4. Who is told, and when

The incident owner decides, with the lawyer. **If in doubt, tell.** These clocks start when we notice, not when we understand. Send what is known and follow up.

| Who                       | How fast                                                                                                                                 | Why                                                                                                                                                                                                                                                                                                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Intuit** (QuickBooks)   | **Within 24 hours**, if systems our app uses, or any QuickBooks customer's data, were or may well have been affected. A suspicion counts | [Their terms](https://developer.intuit.com/app/developer/qbo/docs/legal-agreements/intuit-terms-of-service-for-intuit-developer-services), section 9.3 (12 Nov 2026): what happened, what data. They set the deadline for the fix, 7 days when critical, and may direct how customers are told, so tell Intuit before or together with the clients |
| **The clients affected**  | Without undue delay: our target is **the same day, 24 hours at most**, by phone, then in writing                                         | [GDPR article 33](https://gdpr-info.eu/art-33-gdpr/): we tell the client; the client may then have only 72 hours to tell their own authority. A contract may set a shorter time: check it                                                                                                                                                          |
| **India's CERT-In**       | **Within 6 hours** for the kinds it lists, data breaches among them, where its rules cover us                                            | Its directions of 28 April 2022 ([a law firm's summary](https://nishithdesai.com/research-and-articles/hotline/technology-law-analysis/cert-in-releases-faqs-explaining-the-direction-on-cybersecurity-6139)). The lawyer settles beforehand whether we are covered; six hours is too short to find out                                            |
| **Other authorities**     | The lawyer says                                                                                                                          | US states, the EU, the UK and India each have their own rules                                                                                                                                                                                                                                                                                      |
| **Stripe**                | The same day, if a Stripe key or a Stripe account's data was involved                                                                    | Through Stripe's support, from the account's own dashboard                                                                                                                                                                                                                                                                                         |
| **The supplier involved** | The same day                                                                                                                             | They may see more in their logs than we do in ours                                                                                                                                                                                                                                                                                                 |

What a client is told, in plain words: what happened and when; which of their data; what we have done; what they should do now (for example disconnect QuickBooks, change a password); who to call. Never guess, never play it down, never name another client.

## 5. Close it

1. The incident owner says it is over: the way in is closed, every key it touched is replaced, the logs have been quiet since.
2. Bring back what you switched off, one thing at a time, and look at each.
3. Within a week, write one page: the times, what happened, what helped, what was slow, what will be changed and by whom. No blame. It goes in the private record; a lesson that is safe to publish goes in the lessons page.

## Drill

Once before the release gate, then once a year and whenever this page changes. 45 minutes, the whole team on a call.

1. **Talk it through (20 minutes).** "It is Saturday. Arnav's laptop was stolen from a café an hour ago, unlocked." Each person says what they do, from this page only. Call the phone numbers on the sheet for real.
2. **Do it (15 minutes).** On staging, with a made-up login in a made-up company: lock it out, see its open page stop, run the trace, let it back in. Don't pause beta or sign everyone out: read those two steps aloud.
3. **Write down** how long it took and what was missing.

| Date    | Who | What | Time taken | Result |
| ------- | --- | ---- | ---------- | ------ |
| Not yet |     |      |            |        |
