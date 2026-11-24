-- Seed for LOCAL development and CI only (`supabase db reset`, `supabase start`).
-- It is never applied to the cloud project: only migrations go there.
--
-- It creates two test logins, documented in docs/runbooks/local-logins.md:
--   * a StratiqAI staff admin for the admin console
--   * the founder of "Practice Co", a test company whose onboarding is already complete
-- The passwords below are test-only values for the local stack. They open nothing real.
-- The practice company's numbers arrive in S5 and are loaded by `pnpm fixtures:load`.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
values
  (
    '00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000001',
    'authenticated', 'authenticated', 'admin@stratiqai.local',
    extensions.crypt('LocalAdmin2026', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{"full_name":"Local Admin"}', now(), now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000002',
    'authenticated', 'authenticated', 'founder@practice.stratiqai.local',
    extensions.crypt('LocalFounder2026', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{"full_name":"Practice Founder"}', now(), now(),
    '', '', '', ''
  )
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  now(), now(), now()
from auth.users u
where u.id in ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002')
  and not exists (select 1 from auth.identities i where i.user_id = u.id);

-- The staff admin.
insert into public.staff (user_id, role)
values ('00000000-0000-4000-a000-000000000001', 'admin')
on conflict (user_id) do nothing;

-- The practice company and its founder.
insert into public.companies (id, name, legal_name, stage, team_size, plan_code, is_test, status, onboarding_completed_at)
values (
  '00000000-0000-4000-b000-000000000001', 'Practice Co', 'Practice Co, Inc.', 'seed', 12,
  'design-partner', true, 'active', now()
)
on conflict (id) do nothing;

-- Its onboarding is complete, step by step too (S4.1.1). The row itself is made by the companies trigger.
update public.onboarding_progress
set welcome_seen_at = now(), details_saved_at = now(), plan_status = 'skipped', plan_at = now(),
    quickbooks_status = 'connected', quickbooks_at = now(), stripe_status = 'connected', stripe_at = now(),
    first_sync_status = 'done', first_sync_started_at = now(), first_sync_finished_at = now(),
    first_look_at = now()
where company_id = '00000000-0000-4000-b000-000000000001' and first_look_at is null;

insert into public.memberships (user_id, company_id, role)
values ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-b000-000000000001', 'owner')
on conflict (user_id, company_id) do nothing;
