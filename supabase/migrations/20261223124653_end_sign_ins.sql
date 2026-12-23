-- Security sprint SEC3.C · A lost phone: end every sign-in of one person.
--
-- Staff reset two-step sign-in for someone who lost their phone (docs/runbooks/lost-phone.md). Supabase takes
-- the phone off but leaves the person's other sign-ins open, and the lost phone may hold one. The refresh
-- tokens go with the sessions. Server only: the app has checked the staff member and written the audit entry.
create function public.end_sign_ins(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ended integer;
begin
  delete from auth.sessions where user_id = p_user_id;
  get diagnostics v_ended = row_count;
  return v_ended;
end;
$$;
revoke all on function public.end_sign_ins(uuid) from public, anon, authenticated;
grant execute on function public.end_sign_ins(uuid) to service_role;
