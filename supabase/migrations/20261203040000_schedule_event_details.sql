-- My week: calendar-style events.
-- Adds one-time events (Repeat: Never), a first and last date for repeating
-- ones, plus location, notes and a color. Friends still only see busy times (and the
-- name if you allow it) — never your location, notes or colors.
-- Only ADDS columns; the friends function is replaced to return the dates.

begin;

alter table public.schedule_blocks
  add column if not exists on_date      date,  -- set = happens once, on this date
  add column if not exists starts_on    date,  -- repeating: first date (optional)
  add column if not exists repeat_until date,  -- repeating: last date (optional)
  add column if not exists location     text check (location is null or char_length(location) <= 120),
  add column if not exists notes        text check (notes is null or char_length(notes) <= 1000),
  add column if not exists color        text check (color is null or color in ('rose', 'lavender', 'sky', 'mint', 'peach', 'butter', 'gray'));

alter table public.schedule_blocks
  drop constraint if exists schedule_blocks_on_date_weekday,
  add constraint schedule_blocks_on_date_weekday
    check (on_date is null or weekday = extract(dow from on_date)),
  drop constraint if exists schedule_blocks_repeat_range,
  add constraint schedule_blocks_repeat_range
    check (repeat_until is null or starts_on is null or repeat_until >= starts_on);

-- Same rules as before, plus the dates so Find a time knows which days count.
drop function if exists public.friend_schedules(text[]);
create function public.friend_schedules(p_friend_ids text[])
returns table (user_id text, weekday smallint, start_min smallint, end_min smallint, title text,
               on_date date, starts_on date, repeat_until date)
language sql
stable
security definer
set search_path = ''
as $$
  select b.user_id, b.weekday, b.start_min, b.end_min,
         case when b.is_public then b.title end,
         b.on_date, b.starts_on, b.repeat_until
  from public.schedule_blocks b
  where public.is_bu_student()
    and b.user_id = any (p_friend_ids)
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = public.clerk_user_id() and f.addressee_id = b.user_id)
          or (f.addressee_id = public.clerk_user_id() and f.requester_id = b.user_id))
    );
$$;

revoke execute on function public.friend_schedules(text[]) from public, anon, authenticated;
grant execute on function public.friend_schedules(text[]) to authenticated;

commit;
