-- S6 chunk C · What the data connectors need from the database (ADR-0070, ADR-0021, ADR-0071).
--
-- The connector library (packages/connectors) talks to storage interfaces; the adapters in
-- packages/db/src/connectors implement them over these tables. Only the server's own key writes.
--   * raw_records     : a deletion flag and the source's timestamp. A copy whose content goes back
--                       to an earlier one is stored again as a new version, so the "one row per
--                       content" rule is replaced by the version rule that already exists.
--   * connections     : how it was connected, a fingerprint of the account (never the account ID,
--                       ADR-0071), test or live mode, and when it was disconnected.
--   * sync_cursors    : where a resumable job stopped, per step (S6.2.2).
--   * processed_events: which webhook and catch-up events were already handled (S6.3.1).
--   * connection secrets in Supabase Vault, reached only through three functions the server's key
--     may call (ADR-0021). Tables hold the secret's name, never the secret.

-- ----- raw_records ---------------------------------------------------------------------------------

alter table public.raw_records
  add column deleted boolean not null default false,
  add column source_timestamp bigint check (source_timestamp is null or source_timestamp >= 0);
comment on column public.raw_records.deleted is 'True when the source said the object was deleted. Nothing is erased.';
comment on column public.raw_records.source_timestamp is 'How fresh the copy is (seconds since 1970): the fetch time, or the event''s time. An older copy arriving late is refused.';

-- Content A, then B, then A again is three versions. The version key stays unique, so the same copy
-- can still never be stored twice under one version.
alter table public.raw_records
  drop constraint raw_records_company_id_source_object_type_source_id_payload_key;
create index raw_records_newest_idx on public.raw_records (company_id, source, object_type, source_id, version desc);

-- ----- connections ---------------------------------------------------------------------------------

alter table public.connections
  add column method text check (method is null or method in ('connect', 'direct_key', 'oauth')),
  add column external_account_hash text check (external_account_hash is null or external_account_hash ~ '^[0-9a-f]{64}$'),
  add column livemode boolean,
  add column disconnected_at timestamptz;
comment on column public.connections.method is 'connect (Stripe one-click), direct_key (the practice sandbox or a pasted read-only key), oauth (QuickBooks).';
comment on column public.connections.external_account_hash is 'SHA-256 of the connected account ID, to find the company for a webhook. The ID itself lives only in the secret store (ADR-0071).';
comment on column public.connections.external_account_id is 'Not used for Stripe: the account ID stays in the secret store (ADR-0071).';
create index connections_account_hash_idx on public.connections (external_account_hash)
  where external_account_hash is not null;

-- ----- sync_cursors --------------------------------------------------------------------------------

create table public.sync_cursors (
  company_id uuid not null references public.companies (id) on delete cascade,
  source text not null check (source in ('quickbooks', 'stripe')),
  -- `first-load`, `catch-up` …
  job text not null check (char_length(job) between 1 and 80),
  -- One step of the job: an object type, a report, a month.
  step text not null check (char_length(step) between 1 and 120),
  -- Where to continue from (a Stripe object ID, a position). Never a token.
  cursor text check (cursor is null or char_length(cursor) <= 500),
  done boolean not null default false,
  count integer not null default 0 check (count >= 0),
  meta jsonb not null default '{}'::jsonb check (jsonb_typeof(meta) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (company_id, source, job, step)
);
comment on table public.sync_cursors is 'Where each resumable sync job stopped, per step (S6.2.2). Written only by the sync jobs.';

-- ----- processed_events ----------------------------------------------------------------------------

create table public.processed_events (
  source text not null check (source in ('quickbooks', 'stripe')),
  event_id text not null check (char_length(event_id) between 1 and 200),
  processed_at timestamptz not null,
  primary key (source, event_id)
);
comment on table public.processed_events is 'Source events already handled, so each is processed once (S6.3.1). Written only by the sync jobs.';

-- Both tables: row-level security is on (the event trigger switches it on); no policy, so nobody
-- signed in reads or writes them. Only the server's own key does.
revoke all on public.sync_cursors from anon, authenticated;
revoke all on public.processed_events from anon, authenticated;

-- ----- connection secrets in Vault (ADR-0021) ----------------------------------------------------------

-- A secret's name is `connection/<source>/<company id>` (connectionSecretRef).
create function private.is_connection_secret_ref(p_ref text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_ref ~ '^connection/(stripe|quickbooks)/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
$$;

create function public.connection_secret_put(p_ref text, p_value text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not private.is_connection_secret_ref(p_ref) then
    raise exception 'not a connection secret name' using errcode = '22023';
  end if;
  if p_value is null or char_length(p_value) = 0 or char_length(p_value) > 8000 then
    raise exception 'empty or oversized secret' using errcode = '22023';
  end if;
  select s.id into v_id from vault.secrets s where s.name = p_ref;
  if v_id is null then
    perform vault.create_secret(p_value, p_ref, 'StratiqAI data connection');
  else
    perform vault.update_secret(v_id, p_value);
  end if;
end;
$$;

create function public.connection_secret_get(p_ref text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_value text;
begin
  if not private.is_connection_secret_ref(p_ref) then
    raise exception 'not a connection secret name' using errcode = '22023';
  end if;
  select d.decrypted_secret into v_value from vault.decrypted_secrets d where d.name = p_ref;
  return v_value;
end;
$$;

create function public.connection_secret_delete(p_ref text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_connection_secret_ref(p_ref) then
    raise exception 'not a connection secret name' using errcode = '22023';
  end if;
  delete from vault.secrets s where s.name = p_ref;
end;
$$;

revoke all on function private.is_connection_secret_ref(text) from public, anon, authenticated;
revoke all on function public.connection_secret_put(text, text) from public, anon, authenticated;
revoke all on function public.connection_secret_get(text) from public, anon, authenticated;
revoke all on function public.connection_secret_delete(text) from public, anon, authenticated;
grant execute on function public.connection_secret_put(text, text) to service_role;
grant execute on function public.connection_secret_get(text) to service_role;
grant execute on function public.connection_secret_delete(text) to service_role;
