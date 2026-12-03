-- "My reports & feedback" in My settings.
-- 1. Feedback is now private: you only see what YOU sent (the team still sees
--    everything in Supabase → Table Editor → feedback).
-- 2. You can withdraw a report the team hasn't looked at yet.
-- Nothing is deleted; only who-can-read rules change.

begin;

-- 1. Feedback: only your own
drop policy if exists "Anyone can read feedback" on public.feedback;
drop policy if exists "People can read their own feedback" on public.feedback;
create policy "People can read their own feedback"
  on public.feedback for select to authenticated
  using (user_id = public.clerk_user_id());

revoke select on public.feedback from anon;

-- 2. Reports: withdraw your own while it's still "new"
drop policy if exists "Users can withdraw their own new reports" on public.reports;
create policy "Users can withdraw their own new reports"
  on public.reports for delete to authenticated
  using (reporter_id = public.clerk_user_id() and status = 'new');

grant delete on public.reports to authenticated;

commit;
