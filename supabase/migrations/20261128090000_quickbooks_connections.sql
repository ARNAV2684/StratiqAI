-- S7 chunk C · What the QuickBooks connector needs from the database (S7.1.2, S7.1.3, ADR-0070).
--
--   * connections      : Intuit's environment (sandbox or production) and when the sign-in approval
--                        (the refresh token) lapses if it is never used, for the 14-day early warning.
--   * connector_locks  : a lease per key, so only one worker at a time refreshes a company's
--                        QuickBooks tokens. Intuit swaps the refresh token on every use: two workers
--                        refreshing at once would leave one holding a dead token (stabilization ST5).
--                        A lease (with an expiry) works across separate requests, which a Postgres
--                        advisory lock tied to one database session would not.
-- Only the server's own key reads or writes any of it.

-- ----- connections ---------------------------------------------------------------------------------

alter table public.connections
  add column environment text check (environment is null or environment in ('sandbox', 'production')),
  add column refresh_token_expires_at timestamptz;
comment on column public.connections.environment is 'QuickBooks: Intuit''s sandbox or production. Null for Stripe.';
comment on column public.connections.refresh_token_expires_at is 'QuickBooks: when the sign-in approval lapses if never used. Drives the 14-day warning (S7.1.3).';

-- ----- connector_locks -------------------------------------------------------------------------------

create table public.connector_locks (
  -- `quickbooks-token:<company id>` …
  key text primary key check (char_length(key) between 1 and 200),
  -- Who holds it: a random ID per holder, so only the holder releases it.
  holder uuid not null,
  expires_at timestamptz not null
);
comment on table public.connector_locks is 'Leases, so one worker at a time does a job for a key (the QuickBooks token refresh). Server key only.';
revoke all on public.connector_locks from anon, authenticated;

-- Take the lease when it is free or has expired. True when this holder now holds it.
create function public.connector_lock_acquire(p_key text, p_holder uuid, p_ttl_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_holder uuid;
begin
  if p_ttl_seconds is null or p_ttl_seconds < 1 or p_ttl_seconds > 900 then
    raise exception 'a lease lasts 1 to 900 seconds' using errcode = '22023';
  end if;
  insert into public.connector_locks as l (key, holder, expires_at)
  values (p_key, p_holder, now() + make_interval(secs => p_ttl_seconds))
  on conflict (key) do update
    set holder = excluded.holder, expires_at = excluded.expires_at
    where l.expires_at < now() or l.holder = excluded.holder
  returning holder into v_holder;
  -- No row comes back when someone else holds an unexpired lease.
  return coalesce(v_holder = p_holder, false);
end;
$$;

-- Give the lease back. Only its holder can.
create function public.connector_lock_release(p_key text, p_holder uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.connector_locks where key = p_key and holder = p_holder;
$$;

revoke all on function public.connector_lock_acquire(text, uuid, integer) from public, anon, authenticated;
revoke all on function public.connector_lock_release(text, uuid) from public, anon, authenticated;
grant execute on function public.connector_lock_acquire(text, uuid, integer) to service_role;
grant execute on function public.connector_lock_release(text, uuid) to service_role;
