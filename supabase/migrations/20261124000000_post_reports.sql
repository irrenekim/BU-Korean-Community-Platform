-- Report button on posts.
-- Builds on the "reports" table that was already in schema.sql (it had no button yet).
-- Only ADDS things: two columns, one rule, one index. Nothing is deleted.
--
-- Your team reads reports in Supabase → Table Editor → reports.
-- Set "status" to reviewed or dismissed once you've looked at one.

begin;

alter table public.reports
  add column if not exists details text
    check (details is null or char_length(details) <= 500),
  add column if not exists status text not null default 'new'
    check (status in ('new', 'reviewed', 'dismissed'));

-- One report per person per post.
create unique index if not exists reports_one_per_person
  on public.reports (post_id, reporter_id);

-- Sending a report: BU students only, as themselves, never on their own post.
drop policy if exists "BU students can submit reports" on public.reports;
create policy "BU students can submit reports"
  on public.reports for insert to authenticated
  with check (
    public.is_bu_student()
    and reporter_id = public.clerk_user_id()
    and status = 'new'
    and reason in ('spam', 'harassment', 'inappropriate', 'scam', 'other')
    and not exists (
      select 1 from public.posts p
      where p.id = post_id and p.author_id = public.clerk_user_id()
    )
  );

-- People can see which posts THEY reported (so the site can hide those for them).
-- Nobody can see who else reported what.
drop policy if exists "Users can see their own reports" on public.reports;
create policy "Users can see their own reports"
  on public.reports for select to authenticated
  using (reporter_id = public.clerk_user_id());

grant select, insert on public.reports to authenticated;

commit;
