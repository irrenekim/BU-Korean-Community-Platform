-- @username changes: at most 3 changes in any 30 days.
-- Picking your first @username does not count as a change.
-- Only ADDS things: one table, one function, one trigger. Nothing is deleted.

begin;

-- One row per change. People can read their own history (to see how many
-- changes are left) but can't add, edit or delete rows themselves.
create table if not exists public.username_changes (
  id           bigint generated always as identity primary key,
  user_id      text not null,
  old_username text not null,
  new_username text not null,
  changed_at   timestamptz not null default now()
);

create index if not exists username_changes_user_recent
  on public.username_changes (user_id, changed_at desc);

alter table public.username_changes enable row level security;

drop policy if exists "Users can read their own username changes" on public.username_changes;
create policy "Users can read their own username changes"
  on public.username_changes for select to authenticated
  using (user_id = public.clerk_user_id());

-- Runs before every username update. Blocks the 4th change within 30 days
-- and records the allowed ones.
create or replace function public.limit_username_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent int;
begin
  if old.username is null or new.username is not distinct from old.username then
    return new;
  end if;

  -- One change at a time per person, so two quick saves can't both slip through.
  perform pg_advisory_xact_lock(hashtext('username_change:' || old.user_id));

  select count(*) into recent
  from public.username_changes
  where user_id = old.user_id
    and changed_at > now() - interval '30 days';

  if recent >= 3 then
    raise exception 'username_change_limit'
      using errcode = 'P0001',
            hint = 'You can change your @username 3 times in 30 days.';
  end if;

  insert into public.username_changes (user_id, old_username, new_username)
  values (old.user_id, old.username, new.username);
  return new;
end;
$$;

revoke execute on function public.limit_username_changes() from public, anon, authenticated;

drop trigger if exists profiles_limit_username_changes on public.profiles;
create trigger profiles_limit_username_changes
  before update of username on public.profiles
  for each row execute function public.limit_username_changes();

commit;
