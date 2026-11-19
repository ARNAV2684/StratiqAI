-- S3.1.3 · Staff: the StratiqAI team. Kept apart from client memberships on purpose:
-- being staff gives no membership of any company, and a membership gives no staff power.

create table public.staff (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role text not null check (role in ('admin', 'sales', 'support')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.staff is 'StratiqAI team members and their admin-console role. Not a client membership.';

create trigger staff_set_updated_at
  before update on public.staff
  for each row execute function private.set_updated_at();

revoke all on public.staff from anon, authenticated;
grant select, insert, update, delete on public.staff to authenticated;
grant all on public.staff to service_role;
