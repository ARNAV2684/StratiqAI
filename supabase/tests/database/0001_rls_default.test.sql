-- S1.2.6 · RLS is on by default, and a table with no policy shows nothing to a signed-in user.
begin;
select plan(5);

select has_function('private', 'tables_without_rls', 'the RLS check function exists');

select is_empty(
  $$ select * from private.tables_without_rls() $$,
  'no table in public is missing row-level security'
);

-- A new table gets RLS without anyone asking for it.
create table public.zz_rls_probe (id int primary key, company text);
insert into public.zz_rls_probe values (1, 'acme'), (2, 'globex');
select is(
  (select relrowsecurity from pg_class where oid = 'public.zz_rls_probe'::regclass),
  true,
  'a new public table has RLS switched on automatically'
);

grant select on public.zz_rls_probe to authenticated;
set local role authenticated;
select is_empty($$ select * from public.zz_rls_probe $$, 'with no policy, a signed-in user sees no rows');
reset role;

-- A sample policy: only rows for the company named in the JWT.
create policy probe_own_company on public.zz_rls_probe for select to authenticated
  using (company = (current_setting('request.jwt.claims', true)::jsonb ->> 'company'));
set local role authenticated;
set local request.jwt.claims = '{"company":"acme"}';
select results_eq($$ select id from public.zz_rls_probe $$, $$ values (1) $$, 'the policy shows only the caller''s company');
reset role;

select * from finish();
rollback;
