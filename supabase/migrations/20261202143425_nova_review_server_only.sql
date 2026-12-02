-- S11.4.5, S11.3.4 · The "Nova review" summary, for the server's key only (S11 Wave 3, chunk J, 2 Dec 2026).
--
-- After `nova_review` was applied to the cloud, its security advisors showed two new warnings
-- (`authenticated_security_definer_function_executable`): `nova_review_blocked` and `nova_review_feedback` were
-- SECURITY DEFINER functions in `public` that any signed-in person could call. Nothing leaked (they returned rows
-- to admin and support staff only, and the tables were empty), but since `advisor_fixes` (20 Nov) the rule is
-- that no such function is callable by a signed-in person. So, as `open_break_glass` does:
--   * the server calls them with its own key, after checking the session (`requireStaff`), and passes the
--     staff member's own id from that session, never one from the request;
--   * they check that person's staff role (admin or support) and their own open break-glass inside, and give
--     nothing to anyone else;
--   * the chat link of a blocked draft gets the index the performance advisor asked for.
-- The words themselves are unchanged: read from the tables by the person's own client, under their policies.

drop function public.nova_review_blocked(integer);
drop function public.nova_review_feedback(integer);

-- `words_open`: the staff member holds an open, unexpired break-glass access for that company (as
-- `private.has_break_glass`, for the person passed in rather than the caller).
create function public.nova_review_blocked(p_staff_user_id uuid, p_limit integer default 100)
returns table (
  id uuid,
  company_id uuid,
  company_name text,
  created_at timestamptz,
  attempt smallint,
  failed_count integer,
  model text,
  prompt_version text,
  words_open boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.company_id, c.name, f.created_at, f.attempt, f.failed_count, f.model, f.prompt_version,
         exists (
           select 1 from public.break_glass_access b
            where b.company_id = f.company_id and b.staff_user_id = p_staff_user_id
              and b.closed_at is null and b.expires_at > now()
         )
    from public.nova_checker_failures f
    join public.companies c on c.id = f.company_id
   where exists (
           select 1 from public.staff s
            where s.user_id = p_staff_user_id and s.active and s.role in ('admin', 'support')
         )
   order by f.created_at desc, f.id desc
   limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;

create function public.nova_review_feedback(p_staff_user_id uuid, p_limit integer default 100)
returns table (
  id uuid,
  company_id uuid,
  company_name text,
  created_at timestamptz,
  updated_at timestamptz,
  rating text,
  has_note boolean,
  words_open boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.company_id, c.name, f.created_at, f.updated_at, f.rating, f.note is not null,
         exists (
           select 1 from public.break_glass_access b
            where b.company_id = f.company_id and b.staff_user_id = p_staff_user_id
              and b.closed_at is null and b.expires_at > now()
         )
    from public.nova_answer_feedback f
    join public.companies c on c.id = f.company_id
   where exists (
           select 1 from public.staff s
            where s.user_id = p_staff_user_id and s.active and s.role in ('admin', 'support')
         )
   order by f.created_at desc, f.id desc
   limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;

revoke all on function public.nova_review_blocked(uuid, integer) from public, anon, authenticated;
revoke all on function public.nova_review_feedback(uuid, integer) from public, anon, authenticated;
grant execute on function public.nova_review_blocked(uuid, integer) to service_role;
grant execute on function public.nova_review_feedback(uuid, integer) to service_role;

-- The composite chat link (performance advisor, `unindexed_foreign_keys`). It also serves lookups by chat
-- alone, so the single-column index goes.
create index nova_checker_failures_chat_company on public.nova_checker_failures (conversation_id, company_id);
drop index public.nova_checker_failures_chat;
