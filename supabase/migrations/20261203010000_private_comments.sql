-- Private comments: only the person who wrote the comment and the person who
-- wrote the post can see it. Public comments work exactly as before.
-- Only ADDS one column and swaps the "who can read comments" rule.

begin;

alter table public.comments
  add column if not exists is_private boolean not null default false;

drop policy if exists "BU students can read comments" on public.comments;
create policy "BU students can read comments"
  on public.comments for select to authenticated
  using (
    public.is_bu_student()
    and (
      not is_private
      or author_id = public.clerk_user_id()
      or exists (
        select 1 from public.posts p
        where p.id = comments.post_id and p.author_id = public.clerk_user_id()
      )
    )
  );

commit;
