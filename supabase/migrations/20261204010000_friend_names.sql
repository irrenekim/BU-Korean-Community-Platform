-- Friend requests from a profile card can go to people who never opened Plans,
-- so they may have no name on their profile yet. Show the name from their
-- latest post or comment instead of a blank line.
-- Only REPLACES the my_friends() function (same columns as before).

begin;

create or replace function public.my_friends()
returns table (friendship_id bigint, friend_id text, username text, display_name text, status text, incoming boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id,
         other.id,
         p.username,
         coalesce(
           p.display_name,
           (select po.author_name from public.posts po
             where po.author_id = other.id and po.author_name is not null
             order by po.created_at desc limit 1),
           (select c.author_name from public.comments c
             where c.author_id = other.id and c.author_name is not null
             order by c.created_at desc limit 1)
         ),
         f.status,
         f.addressee_id = public.clerk_user_id()
  from public.friendships f
  cross join lateral (
    select case when f.requester_id = public.clerk_user_id() then f.addressee_id else f.requester_id end as id
  ) other
  left join public.profiles p on p.user_id = other.id
  where public.clerk_user_id() in (f.requester_id, f.addressee_id)
  order by f.status desc, 4;
$$;

revoke execute on function public.my_friends() from public, anon, authenticated;
grant execute on function public.my_friends() to authenticated;

commit;
