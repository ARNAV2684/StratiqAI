# Someone lost their phone

The same for every role: owner, admin, advisor (CFO), member or viewer. They have two-step sign-in on and can't get a code any more, so they can't sign in ([how it works](../architecture/auth-and-sessions.md)). Resetting it takes the phone off their login. Until they set up a new one, their password is all that protects them, so **finding out who is asking matters more than being quick**. Security sprint SEC3.C.

## 1. Check it is really them

A thief who has the password will ask for exactly this.

1. Don't act on the request alone, whichever way it came in: email, chat or a call to us.
2. Call them on a number you had **before** the request, from the contract or the onboarding call. Never one from the message.
3. Can't reach them? Ask the company's owner, on a number you already had. If it is the owner who lost the phone, ask another person you know there.
4. Not sure? Don't reset. Say no, and tell a StratiqAI admin that somebody tried.

## 2. Reset it (a client's person)

For staff **admin** and **support**. Sales can't.

1. Admin console → **Clients** → the company → **Lost phone**.
2. Choose the person, write the reason (what happened and how you checked), tick the box, **Reset two-step sign-in**.
3. Stay on the call. They sign in with their password and are taken to set up the new phone. (While the requirement is off, they find it at **Two-step sign-in** in Settings.)
4. If the old phone was stolen, or they think someone knows their password, have them choose a new password first ("Forgot password").
5. Write to their login address that it was reset, so they hear of it if it wasn't them.

What happens: every sign-in they have ends, so an open page anywhere stops at its next click. The audit log keeps who did it, for whom, when and why (`auth.two_step_reset`). The company's owner and admins can read that entry. If the entry can't be written, nothing is reset.

## A StratiqAI team member

The console refuses: nobody on the team can take another's phone off from inside the app. Check who is asking by a call, then a developer removes it in the Supabase dashboard (**Authentication → Users** → the person → remove their MFA factors) then ends their sign-ins and records it in the SQL editor (taking the phone off does not sign anyone out):

```sql
select public.end_sign_ins('<their user id>');
select public.audit_event('auth.two_step_reset', 'profiles', '<their user id>', null, '{"reason": "<why, and who checked>"}');
```

## Drill

Done once on staging before the release gate, then whenever this page changes.

| Date    | Who | What | Result |
| ------- | --- | ---- | ------ |
| Not yet |     |      |        |
