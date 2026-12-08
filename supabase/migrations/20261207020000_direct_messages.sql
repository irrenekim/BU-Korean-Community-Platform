-- Direct messages: private one-to-one chats between BU students, with blocking.
-- Only ADDS two tables and four helper functions. Nothing existing changes.
-- Run this BEFORE merging the code that uses it.

begin;

---------------------------------------------------------------
-- 1. Messages. A conversation is every message between the same two people.
---------------------------------------------------------------
create table public.direct_messages (
  id           bigint generated always as identity primary key,
  sender_id    text not null default public.clerk_user_id(),
  recipient_id text not null check (char_length(recipient_id) between 1 and 64),
  body         text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at   timestamptz not null default now(),
  read_at      timestamptz,
  check (sender_id <> recipient_id)
);

create index direct_messages_pair_idx on public.direct_messages
  (least(sender_id, recipient_id), greatest(sender_id, recipient_id), id desc);
create index direct_messages_unread_idx on public.direct_messages (recipient_id) where read_at is null;
create index direct_messages_sender_idx on public.direct_messages (sender_id, created_at desc);

---------------------------------------------------------------
-- 2. Blocks. Blocking someone stops messages both ways.
---------------------------------------------------------------
create table public.dm_blocks (
  blocker_id text not null default public.clerk_user_id(),
  blocked_id text not null check (char_length(blocked_id) between 1 and 64),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.direct_messages enable row level security;
alter table public.dm_blocks enable row level security;

-- Is there a block between me and this person, either way?
-- (A function, because the rules below can't see other people's blocks.)
create function public.dm_blocked_with(p_other text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.dm_blocks b
    where (b.blocker_id = public.clerk_user_id() and b.blocked_id = p_other)
       or (b.blocker_id = p_other and b.blocked_id = public.clerk_user_id())
  );
$$;
revoke execute on function public.dm_blocked_with(text) from public, anon, authenticated;
grant execute on function public.dm_blocked_with(text) to authenticated;

-- Only the two people in a conversation can read it.
create policy "Read your own messages"
  on public.direct_messages for select to authenticated
  using (public.is_bu_student() and public.clerk_user_id() in (sender_id, recipient_id));

-- Send as yourself, unread, and only when neither of you blocked the other.
create policy "Send a message"
  on public.direct_messages for insert to authenticated
  with check (
    public.is_bu_student()
    and sender_id = public.clerk_user_id()
    and read_at is null
    and not public.dm_blocked_with(recipient_id)
  );
-- No update or delete rules: messages can't be edited, and "read" is set by dm_mark_read().

create policy "See who you blocked"
  on public.dm_blocks for select to authenticated
  using (blocker_id = public.clerk_user_id());
create policy "Block someone"
  on public.dm_blocks for insert to authenticated
  with check (public.is_bu_student() and blocker_id = public.clerk_user_id());
create policy "Unblock someone"
  on public.dm_blocks for delete to authenticated
  using (blocker_id = public.clerk_user_id());

---------------------------------------------------------------
-- 3. Spam brakes: 20 messages a minute, and new conversations with at most
--    30 different people a day.
---------------------------------------------------------------
create function public.dm_check_rate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.direct_messages m
      where m.sender_id = new.sender_id and m.created_at > now() - interval '1 minute') >= 20 then
    raise exception 'You''re sending messages too fast. Wait a minute and try again.';
  end if;
  if not exists (
       select 1 from public.direct_messages m
       where least(m.sender_id, m.recipient_id) = least(new.sender_id, new.recipient_id)
         and greatest(m.sender_id, m.recipient_id) = greatest(new.sender_id, new.recipient_id)
     )
     and (select count(distinct m.recipient_id) from public.direct_messages m
          where m.sender_id = new.sender_id and m.created_at > now() - interval '1 day') >= 30 then
    raise exception 'You''ve started a lot of new conversations today. Try again tomorrow.';
  end if;
  return new;
end;
$$;
revoke all on function public.dm_check_rate() from public, anon, authenticated;
create trigger direct_messages_rate before insert on public.direct_messages
for each row execute function public.dm_check_rate();

---------------------------------------------------------------
-- 4. Helpers the website calls
---------------------------------------------------------------
-- The name to show for someone: their Plans name, else the name on their latest post or comment.
create function public.dm_name(p_user_id text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_bu_student() then coalesce(
    (select p.display_name from public.profiles p where p.user_id = p_user_id),
    (select po.author_name from public.posts po
      where po.author_id = p_user_id and po.author_name is not null
      order by po.created_at desc limit 1),
    (select c.author_name from public.comments c
      where c.author_id = p_user_id and c.author_name is not null
      order by c.created_at desc limit 1)
  ) end;
$$;
revoke execute on function public.dm_name(text) from public, anon, authenticated;
grant execute on function public.dm_name(text) to authenticated;

-- Your conversations, newest first: who, their name, the last message, and how many are unread.
create function public.dm_conversations()
returns table (other_id text, other_name text, last_body text, last_at timestamptz,
               last_from_me boolean, unread integer, blocked boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select m.id, m.sender_id, m.recipient_id, m.body, m.created_at, m.read_at,
           case when m.sender_id = public.clerk_user_id() then m.recipient_id else m.sender_id end as other_id
    from public.direct_messages m
    where public.is_bu_student()
      and public.clerk_user_id() in (m.sender_id, m.recipient_id)
  ),
  latest as (
    select distinct on (other_id) other_id, body, created_at, sender_id = public.clerk_user_id() as from_me
    from mine
    order by other_id, id desc
  )
  select l.other_id,
         public.dm_name(l.other_id),
         left(l.body, 140),
         l.created_at,
         l.from_me,
         (select count(*)::int from mine u
           where u.other_id = l.other_id and u.recipient_id = public.clerk_user_id() and u.read_at is null),
         exists (select 1 from public.dm_blocks b
           where b.blocker_id = public.clerk_user_id() and b.blocked_id = l.other_id)
  from latest l
  order by l.created_at desc
  limit 200;
$$;
revoke execute on function public.dm_conversations() from public, anon, authenticated;
grant execute on function public.dm_conversations() to authenticated;

-- Opening a conversation marks their messages to you as read.
create function public.dm_mark_read(p_other text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.direct_messages
  set read_at = now()
  where recipient_id = public.clerk_user_id()
    and sender_id = p_other
    and read_at is null;
$$;
revoke execute on function public.dm_mark_read(text) from public, anon, authenticated;
grant execute on function public.dm_mark_read(text) to authenticated;

commit;
