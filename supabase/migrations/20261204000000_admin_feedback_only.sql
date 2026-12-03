-- Preserve every existing submission. Browser clients can submit, never read.
-- Apply after the feedback and private-feedback migrations.
begin;

alter table public.feedback enable row level security;
drop policy if exists "Anyone can read feedback" on public.feedback;
drop policy if exists "People can read their own feedback" on public.feedback;
drop policy if exists "feedback_no_client_reads" on public.feedback;
create policy "feedback_no_client_reads" on public.feedback
  as restrictive for select to anon, authenticated using (false);

-- Table and column grants are independent: revoke BOTH, including legacy grants.
revoke select on public.feedback from public, anon, authenticated;
do $$
declare column_name text;
begin
  for column_name in
    select attname from pg_attribute
    where attrelid = 'public.feedback'::regclass and attnum > 0 and not attisdropped
  loop
    execute format('revoke select (%I) on public.feedback from public, anon, authenticated', column_name);
  end loop;
end $$;

-- Server-only key uses service_role, after Clerk authorization in the API.
grant select on public.feedback to service_role;
-- The existing authenticated INSERT policy and grant are intentionally retained.
commit;
