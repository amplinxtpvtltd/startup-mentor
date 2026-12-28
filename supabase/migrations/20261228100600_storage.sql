-- ============================================================================
-- 20261228100600_storage.sql
--
-- File storage (System Design section 8): private buckets and who may read or write files.
--
--   Bucket           Used for                                   Limit   Types
--   startup-docs     registration documents, pitch deck,        20 MB   PDF, JPEG
--                    profile document replacements
--   onboarding-docs  signed onboarding copies + templates/      20 MB   PDF
--   mentor-docs      signed NDA / MoA + templates/              10 MB   PDF
--   photos           founder / mentor photos, logos              2 MB   PNG, JPEG
--   sop              SOP files (Super Admin)                    10 MB   PDF
--
-- Rules:
--  - Every bucket is PRIVATE. Files are opened only through short-lived signed links that the
--    server creates after checking access and that the virus scan marked the file clean.
--  - Each person writes only inside their own folder: the first folder of the path is their
--    user id ("<user id>/<random name>.pdf"). The record_* functions check the same rule.
--  - Blank templates sit under "templates/" and are written by admins (or the service role).
--  - Size and type limits are enforced by the bucket itself, so a changed browser cannot skip them.
--  - SVG is NOT allowed for logos: SVG can carry scripts. Convert logos to PNG instead.
--    (System Design section 8 allowed SVG for logos; this is a deliberate, safer change to confirm.)
--
-- Depends on: foundation (helpers), startup_registration (my_startup_state), mentors (my_mentor_status).
-- Supabase creates storage.objects with RLS already enabled; this file only adds policies.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. Buckets. `on conflict do nothing` so re-running on a server that already has a bucket
--    does not fail (it also does not change an existing bucket's limits: review those by hand).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('startup-docs',    'startup-docs',    false, 20971520, array['application/pdf', 'image/jpeg']),
  ('onboarding-docs', 'onboarding-docs', false, 20971520, array['application/pdf']),
  ('mentor-docs',     'mentor-docs',     false, 10485760, array['application/pdf']),
  ('photos',          'photos',          false,  2097152, array['image/png', 'image/jpeg']),
  ('sop',             'sop',             false, 10485760, array['application/pdf'])
on conflict (id) do nothing;


-- ---------------------------------------------------------------------------
-- 2. startup-docs
--    Founders upload into their own folder once they have an account. They may replace or
--    delete their files only while still REGISTERING; after submit, a replacement is a NEW
--    file plus a profile change request, so files AmpliNxt already checked never change.
-- ---------------------------------------------------------------------------
create policy startup_docs_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'startup-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.auth_role()) = 'startup'
  );

create policy startup_docs_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'startup-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy startup_docs_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'startup-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.my_startup_state()) = 'REGISTERING'
  )
  with check (
    bucket_id = 'startup-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy startup_docs_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'startup-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.my_startup_state()) = 'REGISTERING'
  );

-- Super Admin and Reviewers read startup documents to review applications.
create policy startup_docs_select_admin on storage.objects
  for select to authenticated
  using (bucket_id = 'startup-docs' and (select public.can_review()));


-- ---------------------------------------------------------------------------
-- 3. onboarding-docs
--    SELECTED startups upload and replace their signed copies in their own folder.
--    Selected / onboarded startups read the blank templates. Admins read everything and
--    write templates.
-- ---------------------------------------------------------------------------
create policy onboarding_docs_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'onboarding-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.my_startup_state()) = 'SELECTED'
  );

create policy onboarding_docs_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'onboarding-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy onboarding_docs_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'onboarding-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.my_startup_state()) = 'SELECTED'
  )
  with check (
    bucket_id = 'onboarding-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy onboarding_docs_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'onboarding-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.my_startup_state()) = 'SELECTED'
  );

create policy onboarding_docs_select_templates on storage.objects
  for select to authenticated
  using (
    bucket_id = 'onboarding-docs'
    and (storage.foldername(name))[1] = 'templates'
    and (select public.my_startup_state()) in ('SELECTED', 'ONBOARDED')
  );

create policy onboarding_docs_select_admin on storage.objects
  for select to authenticated
  using (bucket_id = 'onboarding-docs' and (select public.can_review()));

-- New template versions are new files; old versions are kept (no update / delete policy).
create policy onboarding_docs_insert_templates_admin on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'onboarding-docs'
    and (storage.foldername(name))[1] = 'templates'
    and (select public.can_review())
  );


-- ---------------------------------------------------------------------------
-- 4. mentor-docs
--    Mentors upload, replace and delete their signed NDA / MoA in their own folder while
--    onboarding or fixing items AmpliNxt asked for. Mentors read the blank templates.
--    Admins read everything. Admin-added mentors' files are uploaded by the Edge Function
--    with the service role (which is not limited by these policies).
-- ---------------------------------------------------------------------------
create policy mentor_docs_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'mentor-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.auth_role()) = 'mentor'
  );

create policy mentor_docs_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'mentor-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy mentor_docs_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'mentor-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and coalesce((select public.my_mentor_status()), 'onboarding') in ('onboarding', 'changes_requested')
  )
  with check (
    bucket_id = 'mentor-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy mentor_docs_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'mentor-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and coalesce((select public.my_mentor_status()), 'onboarding') in ('onboarding', 'changes_requested')
  );

create policy mentor_docs_select_templates on storage.objects
  for select to authenticated
  using (
    bucket_id = 'mentor-docs'
    and (storage.foldername(name))[1] = 'templates'
    and (select public.auth_role()) = 'mentor'
  );

create policy mentor_docs_select_admin on storage.objects
  for select to authenticated
  using (bucket_id = 'mentor-docs' and (select public.can_review()));


-- ---------------------------------------------------------------------------
-- 5. photos
--    Startups and mentors manage photos in their own folder at any time.
--    Others see a photo only through a signed link the server creates.
-- ---------------------------------------------------------------------------
create policy photos_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.auth_role()) in ('startup', 'mentor')
  );

create policy photos_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy photos_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy photos_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy photos_select_admin on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 6. sop: Super Admin only. Startups open published SOPs through signed links from the server.
-- ---------------------------------------------------------------------------
create policy sop_select_super_admin on storage.objects
  for select to authenticated
  using (bucket_id = 'sop' and (select public.is_super_admin()));

create policy sop_insert_super_admin on storage.objects
  for insert to authenticated
  with check (bucket_id = 'sop' and (select public.is_super_admin()));

create policy sop_update_super_admin on storage.objects
  for update to authenticated
  using (bucket_id = 'sop' and (select public.is_super_admin()))
  with check (bucket_id = 'sop' and (select public.is_super_admin()));

create policy sop_delete_super_admin on storage.objects
  for delete to authenticated
  using (bucket_id = 'sop' and (select public.is_super_admin()));
