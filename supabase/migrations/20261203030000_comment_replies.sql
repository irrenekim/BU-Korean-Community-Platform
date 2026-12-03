-- Replies to comments, public or private.
-- A private comment or reply is seen only by the person who wrote it and the
-- person it's for: the poster (for a comment on the post) or the commenter
-- (for a reply). Replies to a private comment are always private.
-- Only ADDS columns and a trigger; swaps the "who can read comments" rule.

begin;

alter table public.comments
  add column if not exists parent_id     bigint references public.comments(id) on delete cascade,
  add column if not exists recipient_id  text,
  add column if not exists reply_to_name text;

create index if not exists comments_parent_idx on public.comments (parent_id);

-- Older private comments were for the poster.
update public.comments c
set recipient_id = p.author_id, reply_to_name = p.author_name
from public.posts p
where p.id = c.post_id and c.recipient_id is null;

-- Fills in who a comment is for, on the server, so nobody can fake it.
-- Replies hang under the first comment of the thread (one level deep).
create or replace function public.prepare_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  parent public.comments%rowtype;
  post   public.posts%rowtype;
  me     text := public.clerk_user_id();
begin
  if new.parent_id is null then
    select * into post from public.posts where id = new.post_id;
    new.recipient_id := post.author_id;
    new.reply_to_name := post.author_name;
    return new;
  end if;

  select * into parent from public.comments where id = new.parent_id;
  if not found or parent.post_id <> new.post_id then
    raise exception 'reply_parent_not_found' using errcode = 'P0001';
  end if;
  -- You can only reply to something you can see.
  if parent.is_private and me is distinct from parent.author_id and me is distinct from parent.recipient_id then
    raise exception 'reply_parent_not_found' using errcode = 'P0001';
  end if;

  -- Replying under your own comment continues the conversation with whoever
  -- that comment was for; otherwise the reply is for the comment's author.
  if parent.author_id = me then
    new.recipient_id := parent.recipient_id;
    new.reply_to_name := parent.reply_to_name;
  else
    new.recipient_id := parent.author_id;
    new.reply_to_name := parent.author_name;
  end if;
  if parent.is_private then
    new.is_private := true;
  end if;
  if parent.parent_id is not null then
    new.parent_id := parent.parent_id;
  end if;
  return new;
end;
$$;

revoke execute on function public.prepare_comment() from public, anon, authenticated;

drop trigger if exists comments_prepare on public.comments;
create trigger comments_prepare
  before insert on public.comments
  for each row execute function public.prepare_comment();

drop policy if exists "BU students can read comments" on public.comments;
create policy "BU students can read comments"
  on public.comments for select to authenticated
  using (
    public.is_bu_student()
    and (
      not is_private
      or author_id = public.clerk_user_id()
      or recipient_id = public.clerk_user_id()
    )
  );

commit;
