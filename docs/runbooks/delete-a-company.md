# Deleting a company's data

A company leaves and asks us to delete what we hold. This is done by hand, about 30 minutes, by a StratiqAI admin with access to the database's SQL editor. **It can't be undone**, so a second person reads the company's name and id aloud with you before step 5. Security sprint SEC5.C.

Every SQL block below is run in the Supabase dashboard's **SQL editor**, on the project that holds the company. Replace each `<...>` first. CI runs the counting, login and deletion blocks on a full made-up company (`supabase/tests/database/0011_every_company_table.test.sql`), so change them there and here together.

## 1. Check the request is real

1. It must come from the company's **owner**. Call them on a number you had before the request, never one from the message.
2. Ask if they need a copy of anything first. After step 5 there is nothing left to export.
3. Open a line in the **private offboarding register** (kept by Arnav, never in this public repo): a request number, the company, who asked, how you checked, the date.

## 2. Find the company and count what we hold

```sql
select id, name, status, created_at from public.companies order by created_at;
```

Copy the id. Then count, and paste the result into the register:

<!-- sql:held -->

```sql
with target as (select '<company id>'::text as id),
held as (
  select c.table_name::text as place,
         (xpath('/row/n/text()', query_to_xml(
           format('select count(*) as n from public.%I where company_id = %L', c.table_name, t.id),
           false, true, '')))[1]::text::bigint as things
    from information_schema.columns c
    join information_schema.tables b
      on b.table_schema = c.table_schema and b.table_name = c.table_name and b.table_type = 'BASE TABLE'
   cross join target t
   where c.table_schema = 'public' and c.column_name = 'company_id'
  union all
  select 'companies', count(*) from public.companies x, target t where x.id::text = t.id
  union all
  select 'leads', count(*) from public.leads x, target t where x.converted_company_id::text = t.id
  union all
  select 'connector_locks', count(*) from public.connector_locks x, target t where x.key like '%:' || t.id
  union all
  select 'stored keys (Vault)', count(*) from vault.secrets x, target t where x.name like '%/' || t.id
)
select place, things from held where things > 0 order by place
```

It finds every table with a company in it by itself, so a table added later is counted too.

## 3. Cut the connections

First see whether another company of ours reads the same QuickBooks or Stripe account. This lists any:

```sql
select k.source, other.name as also_used_by
  from public.connections k
  join public.connections o on o.source = k.source and o.external_account_hash = k.external_account_hash
   and o.company_id <> k.company_id and o.status = 'connected'
  join public.companies other on other.id = o.company_id
 where k.company_id = '<company id>';
```

If it lists one, disconnecting may cut that company off too. Tell its owner first; they may have to reconnect.

1. Ask the owner to open **Connections** and press **Disconnect** on QuickBooks and on Stripe. This ends our access at QuickBooks and deletes our stored keys. Only the company's owner or an admin can do it, not our team.
2. For Stripe, they also remove the app at Stripe: **Settings → Installed apps → StratiqAI → Uninstall**. If they gave us a key instead, they delete that key in Stripe.
3. **Nobody at the company can do it?** Delete our stored keys yourself, then ask them in writing to remove StratiqAI inside QuickBooks and Stripe. Our access is over either way, because the keys are gone.

```sql
select public.connection_secret_delete('connection/quickbooks/<company id>');
select public.connection_secret_delete('connection/stripe/<company id>');
```

## 4. List the logins that go with it

Do this **before** step 5: afterwards nothing says who belonged to the company. Save the result.

<!-- sql:logins -->

```sql
select p.id, p.email,
       case
         when exists (select 1 from public.staff s where s.user_id = p.id) then 'keep: our team'
         when exists (select 1 from public.memberships m
                       where m.user_id = p.id and m.company_id <> '<company id>') then 'keep: has another company'
         when exists (select 1 from public.invites i
                       where i.status = 'pending' and i.company_id <> '<company id>'
                         and (i.invited_user_id = p.id or i.email = lower(p.email))) then 'keep: invited elsewhere'
         else 'delete'
       end as login
  from public.profiles p
 where p.id in (select user_id from public.memberships where company_id = '<company id>'
                union
                select invited_user_id from public.invites where company_id = '<company id>')
 order by p.email
```

A CFO with other clients keeps their login. They only lose this company.

## 5. Delete

Read the name and the id aloud with the second person. Then:

<!-- sql:delete -->

```sql
do $$
declare
  v_company uuid := '<company id>';
  v_name text := '<company name, exactly as step 2 shows it>';
  v_request text := '<request number from the register>';
begin
  if not exists (select 1 from public.companies where id = v_company and name = v_name) then
    raise exception 'No company has this id and this name together. Nothing was deleted.';
  end if;
  if exists (select 1 from vault.secrets where name like '%/' || v_company::text) then
    raise exception 'A QuickBooks or Stripe key is still stored. Do step 3 first. Nothing was deleted.';
  end if;
  delete from public.leads where converted_company_id = v_company;
  delete from public.connector_locks where key like '%:' || v_company::text;
  delete from public.companies where id = v_company;
  perform public.audit_event('companies.offboarded', 'companies', v_company::text, v_company,
    jsonb_build_object('request', v_request));
end;
$$
```

It is all or nothing: if it stops with an error, nothing was deleted. If the editor gives up on time ("statement timeout"), put `set statement_timeout = '15min';` on a line above it and run both together.

It removes the books as we received them and as we cleaned them, every saved set of numbers, what-ifs and decisions, chats with Nova, Nova's memories **with their fingerprints (embeddings)**, action items, invites, memberships, and the early-access form the company first sent us.

Then, for each login marked **delete** in step 4: **Authentication → Users** → the person → **Delete user**. That also removes their name and email.

## 6. Check nothing is left

1. Wait 5 minutes, so a sync that was already running has ended. Then run step 2's count again. The only line left must be **`audit_log`**. Anything else: stop, write it down, and tell a developer.
2. Ask the owner to reload the app. None of the company's data may show, whether or not they kept their login.
3. Paste the result into the register.

## 7. Record when the last copies expire

| Where                    | What it holds                                                               | When it goes                                                                                                                               |
| ------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Database backups         | Everything, as of each night                                                | Production keeps 7 days: write **the deletion date + 8 days** in the register. Look at Database → Backups that day. Staging has no backups |
| A restore drill's copy   | Everything, if a drill is open                                              | Delete that project now ([restore.md](restore.md), step 7)                                                                                 |
| Resend                   | The emails we sent: addresses, and the figures in a morning email           | When Resend's own log expires. Write the date its dashboard shows for our plan                                                             |
| Inngest                  | Job history: the company's id, counts and short notes on problem records    | When Inngest's own history expires. Write the date its dashboard shows for our plan                                                        |
| Vercel and Supabase logs | Page addresses, times and ids                                               | On their own schedule. Write the date for our plan                                                                                         |
| Anthropic, ElevenLabs    | What Nova sent to answer and to speak ([list](../security/ai-data-flow.md)) | By their terms for our account                                                                                                             |
| Our own email and files  | The contract, letters, anything they sent us                                | By hand: delete what the contract doesn't make us keep                                                                                     |

**If the database is ever restored from a backup,** every deletion made after that backup comes back. Do them again from the register before anyone uses it.

## 8. Tell the owner

Write to them: what was deleted, on which day, the day the last backup expires, and what we keep.

**What we keep:** the audit log. It can't be edited or deleted, on purpose. For this company it holds ids, what kind of row changed and when, and the internet address and browser of who did it. It also keeps the reasons our own team typed when they opened the company's data for support or reset someone's phone, and those may name a person. It copies no chats, emails or amounts from the books.

## Drill

Done once on staging, on a made-up company, before the release gate; again whenever this page changes.

Make a **new** test company for it, connect the practice QuickBooks and Stripe, ask Nova one question and keep one memory, then follow every step above. **Staging's test companies share the same practice QuickBooks and Stripe**, so expect to reconnect Sandbox Co afterwards (step 3 lists it).

| Date    | Who | Company | Left after step 6 | Time taken | Notes |
| ------- | --- | ------- | ----------------- | ---------- | ----- |
| Not yet |     |         |                   |            |       |
