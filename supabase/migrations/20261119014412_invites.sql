-- S3.1.5 · Invites: the only way into the app (L5). Staff invite a founder as owner;
-- owners and admins invite teammates as member or viewer.

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 3 and 320 and email = lower(email)),
  company_id uuid not null references public.companies (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member', 'viewer')),
  -- Who sent it. Null when the sender's login has since been removed.
  invited_by uuid references public.profiles (id) on delete set null,
  -- The login Supabase Auth created for the invitee, once the email has gone out.
  invited_user_id uuid references public.profiles (id) on delete set null,
  -- The lead this invite came from, when it came from "Convert to client".
  lead_id uuid references public.leads (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'cancelled', 'expired')),
  -- Null until the invite email has actually been sent.
  sent_at timestamptz,
  send_count integer not null default 0 check (send_count >= 0),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.invites is 'Invitations into a client company. The invitee sets their own password.';

create index invites_company_id_idx on public.invites (company_id);
create index invites_email_idx on public.invites (email);
-- One open invite per person per company.
create unique index invites_one_pending_per_email_company
  on public.invites (company_id, email) where status = 'pending';

create trigger invites_set_updated_at
  before update on public.invites
  for each row execute function private.set_updated_at();

revoke all on public.invites from anon, authenticated;
grant select, insert, update on public.invites to authenticated;
grant all on public.invites to service_role;
