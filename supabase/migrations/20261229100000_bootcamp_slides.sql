-- ============================================================================
-- 20261229100000_bootcamp_slides.sql
--
-- Slides of a boot camp session (Startup PRD S-12): a private bucket, who may read it, and the
-- function the "Slides" button calls. bootcamp_sessions.slides_path holds the file path.
--
-- Depends on: startup_registration (my_startup_id), bootcamp_investors_sops, storage.
-- Rollback: drop the three policies and the function, then empty and delete the bucket.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('bootcamp-slides', 'bootcamp-slides', false, 20971520, array['application/pdf'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 1. my_bootcamp_slides_path(session): the slides path, only for a startup that ATTENDED the
--    session. NULL when there are no slides or the startup did not attend.
-- ---------------------------------------------------------------------------
create function public.my_bootcamp_slides_path(p_session_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select b.slides_path
  from public.bootcamp_sessions b
  join public.bootcamp_registrations r on r.session_id = b.id
  where b.id = p_session_id
    and b.published
    and r.startup_id = public.my_startup_id()
    and r.attended
$$;

revoke all on function public.my_bootcamp_slides_path(uuid) from public, anon;
grant execute on function public.my_bootcamp_slides_path(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. can_read_bootcamp_slides(path): used by the storage policy below. A policy runs with the
--    caller's rights and startups cannot read bootcamp_sessions, so a definer function looks it up.
-- ---------------------------------------------------------------------------
create function public.can_read_bootcamp_slides(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.bootcamp_sessions b
    join public.bootcamp_registrations r on r.session_id = b.id
    where b.slides_path = p_path
      and b.published
      and r.startup_id = public.my_startup_id()
      and r.attended
  )
$$;

revoke all on function public.can_read_bootcamp_slides(text) from public, anon;
grant execute on function public.can_read_bootcamp_slides(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Who may read and write the files.
-- ---------------------------------------------------------------------------
create policy bootcamp_slides_select_attended on storage.objects
  for select to authenticated
  using (bucket_id = 'bootcamp-slides' and public.can_read_bootcamp_slides(name));

create policy bootcamp_slides_select_super_admin on storage.objects
  for select to authenticated
  using (bucket_id = 'bootcamp-slides' and (select public.is_super_admin()));

create policy bootcamp_slides_insert_super_admin on storage.objects
  for insert to authenticated
  with check (bucket_id = 'bootcamp-slides' and (select public.is_super_admin()));
