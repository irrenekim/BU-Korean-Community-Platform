-- PDF attachments on posts (class notes, a lease, a flyer…).
-- Works like post photos (20261123000000_post_images.sql): a private bucket,
-- links signed for an hour, and only BU students can open them.
-- Only ADDS one column to posts, a storage bucket and its rules.
-- Run this BEFORE merging the code that uses it.

begin;

-- Each PDF on a post: {"path": "<user id>/<random>.pdf", "name": "Lecture 3.pdf", "size": 123456}
alter table public.posts add column if not exists files jsonb not null default '[]'::jsonb;
alter table public.posts add constraint posts_files_limit check (
  jsonb_typeof(files) = 'array' and jsonb_array_length(files) <= 3
);
create index if not exists posts_files_gin on public.posts using gin (files jsonb_path_ops);

-- Private: never a permanent public link. 10MB each, PDF only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-files', 'post-files', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

create policy "BU students upload their own post PDFs"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'post-files'
  and public.is_bu_student()
  and (storage.foldername(name))[1] = public.clerk_user_id()
  and lower(storage.extension(name)) = 'pdf'
);

create policy "BU students read attached PDFs or their own uploads"
on storage.objects for select to authenticated
using (
  bucket_id = 'post-files'
  and public.is_bu_student()
  and (
    (storage.foldername(name))[1] = public.clerk_user_id()
    or exists (
      select 1 from public.posts p
      where p.files @> jsonb_build_array(jsonb_build_object('path', storage.objects.name))
    )
  )
);
-- No client update/upsert/delete policy: saved files can't be swapped out.
-- Removing a PDF from a post removes the reference; cleaning up Storage is an
-- admin task through the Storage API, never DELETE on storage.objects.

-- Someone calling the database directly must follow the same rules as the website.
create function public.validate_post_files()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  item jsonb;
  file_path text;
  seen text[] := '{}';
begin
  if tg_op = 'UPDATE' and new.files is not distinct from old.files and new.author_id is not distinct from old.author_id then
    return new;
  end if;
  if jsonb_typeof(new.files) <> 'array' or jsonb_array_length(new.files) > 3 then
    raise exception 'A post can have at most 3 PDFs';
  end if;
  for item in select value from jsonb_array_elements(new.files) loop
    if jsonb_typeof(item) <> 'object'
       or jsonb_typeof(item->'path') <> 'string'
       or jsonb_typeof(item->'name') <> 'string'
       or jsonb_typeof(item->'size') <> 'number'
       or (select count(*) from jsonb_object_keys(item)) <> 3
       or char_length(item->>'name') not between 5 and 120
       or lower(right(item->>'name', 4)) <> '.pdf' then
      raise exception 'Each PDF needs a path, a name ending in .pdf and a size';
    end if;
    file_path := item->>'path';
    if file_path = any(seen) then raise exception 'Duplicate PDF'; end if;
    seen := array_append(seen, file_path);
    if split_part(file_path, '/', 1) <> new.author_id or not exists (
      select 1 from storage.objects o
      where o.bucket_id = 'post-files' and o.name = file_path
        and o.metadata->>'mimetype' = 'application/pdf'
        and (o.metadata->>'size')::bigint between 1 and 10485760
    ) then
      raise exception 'Attach only your own uploaded PDFs (max 10MB each)';
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function public.validate_post_files() from public, anon, authenticated;
create trigger validate_post_files before insert or update of files, author_id
on public.posts for each row execute function public.validate_post_files();

commit;
