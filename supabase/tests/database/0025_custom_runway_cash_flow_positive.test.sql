-- ADR-0101 (rules 2026.12.05-1, 5 Dec 2026) · A saved what-if line may hold the new projected-runway
-- status `cash_flow_positive`, like the other three, and still never a card's number or the over-cap
-- flags (those are Base's, Best's and Worst's only). Written by the server's own key, as 0018 does.
begin;
select plan(3);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@acme.test');

insert into public.companies (id, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'Acme');

insert into public.memberships (user_id, company_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'owner');

set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
set local request.headers = '{"x-sq-actor":"a0000000-0000-4000-8000-000000000001"}';

select lives_ok(
  $$ select public.save_engine_run(
       '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"custom_saved","status":"succeeded",
         "as_of":"2026-12-05","rules_version":"2026.12.05-1","assumptions_version":"L13-L14+custom.v1",
         "input_hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}',
       '[{"metric":"projected_runway_status:cash_flow_positive","period":"as-of","scenario":"custom","value":1,"unit":"flag","label":"","sources":[]}]') $$,
  'a what-if line can say the company turns cash-flow positive'
);

select throws_ok(
  $$ select public.save_engine_run(
       '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"custom_saved","status":"succeeded",
         "as_of":"2026-12-05","rules_version":"2026.12.05-1","assumptions_version":"L13-L14+custom.v2",
         "input_hash":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}',
       '[{"metric":"growth_revenue_over_cap","period":"as-of","scenario":"custom","value":1,"unit":"flag","label":"","sources":[]}]') $$,
  '23514', null,
  'a what-if line never holds an over-cap flag'
);

select lives_ok(
  $$ select public.save_engine_run(
       '{"company_id":"c0000000-0000-4000-8000-00000000000a","trigger":"nightly","status":"succeeded",
         "as_of":"2026-12-05","rules_version":"2026.12.05-1","assumptions_version":"L13-L14",
         "input_hash":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}',
       '[{"metric":"growth_revenue_over_cap","period":"as-of","scenario":"worst","value":1,"unit":"flag","label":"","sources":[]},
         {"metric":"forecast_status:insufficient_data","period":"as-of","scenario":"","value":1,"unit":"flag","label":"","sources":[]}]') $$,
  'Worst may hold an over-cap flag, and a run may say it has no forecast'
);

select * from finish();
rollback;
