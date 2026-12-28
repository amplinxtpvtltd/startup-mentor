-- ============================================================================
-- 20261228100200_mentors.sql
--
-- Mentors (Mentor PRD sections 2 and 6, System Design section 5 "People"). It creates:
--   mentors, mentor_documents (signed NDA / MoA), the helpers my_mentor_id / my_mentor_status,
--   the contact-free view mentor_directory (what onboarded startups see), and the functions
--   a mentor calls during onboarding: save_mentor_onboarding_draft, record_mentor_document,
--   clear_mentor_document.
--
-- Depends on: foundation (profiles, invitations, helpers) and 20261228100100_startup_registration.sql
-- (my_startup_state, used by the directory view).
--
-- Not here (on purpose):
--  - submit_mentor_onboarding and the profile-edit functions create rows in `requests`,
--    so they live in 20261228100300_requests_mentoring.sql, after that table exists.
--  - Creating invited / admin-added mentors and their credentials is done by Edge Functions
--    with the service role (System Design section 7), never from the browser.
--  - Admin decisions (approve, request changes, not approve, association) are `admin_*`
--    functions of the Superadmin app, added in a later migration.
--
-- Rules: RLS on every table, revoke-then-grant, security definer + search_path = '',
-- the browser never writes tables directly. Errors are short codes the app translates.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. mentors: one row per mentor account (Mentor PRD section 2).
--
--    status = the mentor's access state (Mentor PRD section 2.3). It decides which pages open
--    and is changed only by server functions (submit) and admin functions (decisions).
--    "INVITED" is not a row state: before the invitation is accepted there is no account,
--    only an `invitations` row.
--
--    The live profile columns are what startups see (Mentor PRD M-26). While onboarding,
--    the step answers live in `onboarding_drafts`; submit_mentor_onboarding copies them into
--    the typed columns, whose checks then re-validate every value.
-- ---------------------------------------------------------------------------
create table public.mentors (
  id                   uuid primary key default gen_random_uuid(),
  profile_id           uuid not null unique references public.profiles (id) on delete cascade,
  status               text not null default 'onboarding' check (status in (
                         'onboarding', 'pending_approval', 'changes_requested', 'not_approved',
                         'active', 'association_ended', 'blocked')),
  added_by             text not null default 'self' check (added_by in ('self', 'invite', 'admin')),
  invitation_id        uuid references public.invitations (id),

  -- Onboarding drafts (steps 1, 2, 3, 5, 7). Size-limited, checked in full at submit.
  onboarding_drafts    jsonb not null default '{}'::jsonb
                         check (jsonb_typeof(onboarding_drafts) = 'object'
                                and pg_column_size(onboarding_drafts) <= 100000),

  -- Live profile (what startups see). Limits match src/lib/mentor/profile.ts.
  city                 text check (city is null or char_length(city) between 2 and 80),
  state                text check (state is null or char_length(state) between 2 and 80),
  linkedin             text check (linkedin is null or (linkedin ~ '^https://([a-z0-9-]+\.)?linkedin\.com/' and char_length(linkedin) <= 300)),
  designation          text check (designation is null or char_length(designation) between 2 and 100),
  organisation         text check (organisation is null or char_length(organisation) between 2 and 120),
  experience           text check (experience is null or experience in ('0-5', '5-10', '10-15', '15-20', '20+')),
  bio                  text check (bio is null or char_length(bio) between 100 and 600),
  domains              text[] not null default '{}' check (cardinality(domains) <= 12),
  other_domains        text[] not null default '{}' check (cardinality(other_domains) <= 5),
  skills               text[] not null default '{}' check (cardinality(skills) <= 15),
  stages               text[] not null default '{}' check (cardinality(stages) <= 5),
  engagement_model     text not null default 'pro-bono' check (engagement_model in ('pro-bono', 'paid', 'equity')),
  engagement_note      text check (engagement_note is null or char_length(engagement_note) between 1 and 300),
  hours_per_month      smallint check (hours_per_month is null or hours_per_month between 1 and 160),
  capacity             smallint not null default 1 check (capacity between 1 and 10),   -- max startups at once
  available_days       text[] not null default '{}'
                         check (available_days <@ array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']),
  available_from       time,                                                       -- IST
  available_to         time,
  photo_path           text check (photo_path is null or char_length(photo_path) between 3 and 400),

  -- Review outcome (written by admin functions; read by the mentor on "Approval status", M-15).
  submitted_at         timestamptz,
  review_note          text check (review_note is null or char_length(review_note) <= 1000),
  change_items         jsonb not null default '[]'::jsonb check (jsonb_typeof(change_items) = 'array'),
  not_approved_reason  text check (not_approved_reason is null or char_length(not_approved_reason) <= 500),
  decided_by           uuid references public.profiles (id),
  decided_at           timestamptz,

  -- Association term (Mentor PRD M-25).
  term_start           date,
  term_end             date,

  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  -- Paid and Equity need a short note about the fee or the equity expected.
  check (engagement_model = 'pro-bono' or engagement_note is not null),
  check (available_from is null or available_to is null or available_from < available_to),
  check (term_start is null or term_end is null or term_start < term_end),
  -- Once past onboarding, the profile startups will see must be complete (skills 3 to 15).
  check (status = 'onboarding' or (
    city is not null and state is not null and designation is not null and organisation is not null
    and experience is not null and bio is not null and cardinality(skills) >= 3
  ))
);

create index mentors_status_idx on public.mentors (status);

create trigger mentors_set_updated_at
  before update on public.mentors
  for each row execute function public.set_updated_at();

alter table public.mentors enable row level security;
revoke all on table public.mentors from anon, authenticated;
grant select on table public.mentors to authenticated;

-- A mentor reads their own row (profile, status, review note).
create policy mentors_select_own on public.mentors
  for select to authenticated
  using (profile_id = (select auth.uid()));

-- Admin roles read every mentor. Startups read only the contact-free view below.
create policy mentors_select_admin on public.mentors
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 2. Helpers: the signed-in mentor's id and status (NULL for anyone else).
-- ---------------------------------------------------------------------------
create function public.my_mentor_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id
  from public.mentors m
  where m.profile_id = (select auth.uid())
    and public.auth_role() = 'mentor'
$$;

create function public.my_mentor_status()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.status
  from public.mentors m
  where m.profile_id = (select auth.uid())
    and public.auth_role() = 'mentor'
$$;

revoke all on function public.my_mentor_id()     from public, anon;
revoke all on function public.my_mentor_status() from public, anon;
grant execute on function public.my_mentor_id()     to authenticated;
grant execute on function public.my_mentor_status() to authenticated;


-- ---------------------------------------------------------------------------
-- 3. mentor_documents: the signed NDA and MoA (onboarding step 6 / file step7).
--    Metadata only; the file is in the private bucket `mentor-docs` under the mentor's folder.
--    PDF only, 10 MB max (System Design section 8). Served only once the scan is clean.
-- ---------------------------------------------------------------------------
create table public.mentor_documents (
  id             uuid primary key default gen_random_uuid(),
  mentor_id      uuid not null references public.mentors (id) on delete cascade,
  doc_type       text not null check (doc_type in ('nda', 'moa')),
  storage_path   text not null check (char_length(storage_path) between 3 and 400),
  file_name      text not null check (char_length(file_name) between 1 and 120),
  size_bytes     integer not null check (size_bytes between 1 and 10485760),        -- 10 MB
  mime_type      text not null default 'application/pdf' check (mime_type = 'application/pdf'),
  status         text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  scan_status    text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected')),
  reject_reason  text check (reject_reason is null or char_length(reject_reason) <= 500),
  verified_by    uuid references public.profiles (id),
  verified_at    timestamptz,
  uploaded_at    timestamptz not null default now(),
  unique (mentor_id, doc_type)
);

alter table public.mentor_documents enable row level security;
revoke all on table public.mentor_documents from anon, authenticated;
grant select on table public.mentor_documents to authenticated;

create policy mentor_documents_select_own on public.mentor_documents
  for select to authenticated
  using (mentor_id = (select public.my_mentor_id()));

-- Compliance documents: AmpliNxt admins only (System Design section 10).
create policy mentor_documents_select_admin on public.mentor_documents
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 4. mentor_directory: the mentor list an ONBOARDED startup browses (Startup PRD S-13, S-14).
--    Active mentors only, and NO email or phone (System Design section 6: contact privacy is
--    done with views, so a mistake in a screen cannot leak them).
--    Owner-rights view (startups have no right on `mentors`), limited by the WHERE clause to
--    onboarded startups and admins; security_barrier stops crafted filters from leaking rows.
--
--    `model` is returned in the key the Startup app uses ('probono', 'paid', 'equity');
--    the mentor app stores 'pro-bono'. `years` is the lower end of the experience band.
-- ---------------------------------------------------------------------------
create view public.mentor_directory
with (security_barrier = true)
as
select
  m.id,
  p.full_name                                       as name,
  concat_ws(', ', m.designation, m.organisation)    as title,
  m.experience,
  case m.experience
    when '0-5'   then 0
    when '5-10'  then 5
    when '10-15' then 10
    when '15-20' then 15
    when '20+'   then 20
  end                                               as years,
  m.skills                                          as expertise,
  m.domains,
  case m.engagement_model when 'pro-bono' then 'probono' else m.engagement_model end as model,
  m.hours_per_month                                 as hours,
  m.bio,
  m.skills,
  m.stages
from public.mentors m
join public.profiles p on p.id = m.profile_id
where m.status = 'active'
  and p.status = 'active'
  and ((select public.my_startup_state()) = 'ONBOARDED' or (select public.is_admin()));

revoke all on table public.mentor_directory from anon, authenticated;
grant select on table public.mentor_directory to authenticated;


-- ---------------------------------------------------------------------------
-- 5. save_mentor_onboarding_draft(key, data): autosave of one onboarding step (Mentor PRD M-07 to M-13).
--    - Only a mentor account that is onboarding, or fixing items AmpliNxt asked for, may save.
--    - The first save of a self-registered mentor creates their mentors row. Invited and
--      admin-added mentors already have one (created by the Edge Function).
--    - Keys match src/lib/mentor/onboarding.ts: step1, step2, step3, step5, step7.
-- ---------------------------------------------------------------------------
create function public.save_mentor_onboarding_draft(p_key text, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_status text;
begin
  if public.auth_role() is distinct from 'mentor' then
    raise exception 'not_a_mentor';
  end if;
  if p_key is null or p_key not in ('step1', 'step2', 'step3', 'step5', 'step7') then
    raise exception 'invalid_step';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'invalid_draft';
  end if;

  insert into public.mentors (profile_id, added_by)
  values (v_uid, 'self')
  on conflict (profile_id) do nothing;

  select m.status into v_status
  from public.mentors m
  where m.profile_id = v_uid
  for update;

  if v_status not in ('onboarding', 'changes_requested') then
    raise exception 'not_editable';
  end if;

  update public.mentors m
  set onboarding_drafts = m.onboarding_drafts || jsonb_build_object(p_key, p_data)
  where m.profile_id = v_uid;
end;
$$;

revoke all on function public.save_mentor_onboarding_draft(text, jsonb) from public, anon;
grant execute on function public.save_mentor_onboarding_draft(text, jsonb) to authenticated;


-- ---------------------------------------------------------------------------
-- 6. record_mentor_document(type, path, name, size): saves the metadata of a signed NDA or MoA
--    the mentor just uploaded to `mentor-docs` (Mentor PRD M-13).
--    The path must be inside the mentor's own folder. A new upload replaces the old record
--    and waits for a fresh check and virus scan.
-- ---------------------------------------------------------------------------
create function public.record_mentor_document(
  p_doc_type text,
  p_path     text,
  p_name     text,
  p_size     integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_mentor_id uuid;
  v_status    text;
begin
  if public.auth_role() is distinct from 'mentor' then
    raise exception 'not_a_mentor';
  end if;
  if p_path is null or split_part(p_path, '/', 1) <> v_uid::text then
    raise exception 'invalid_path';
  end if;

  select m.id, m.status into v_mentor_id, v_status
  from public.mentors m
  where m.profile_id = v_uid
  for update;

  if v_mentor_id is null then
    raise exception 'no_mentor';
  end if;
  if v_status not in ('onboarding', 'changes_requested') then
    raise exception 'not_editable';
  end if;

  insert into public.mentor_documents (mentor_id, doc_type, storage_path, file_name, size_bytes)
  values (v_mentor_id, p_doc_type, p_path, left(p_name, 120), p_size)
  on conflict (mentor_id, doc_type) do update
    set storage_path  = excluded.storage_path,
        file_name     = excluded.file_name,
        size_bytes    = excluded.size_bytes,
        status        = 'pending',
        scan_status   = 'pending',
        reject_reason = null,
        verified_by   = null,
        verified_at   = null,
        uploaded_at   = now();
end;
$$;

revoke all on function public.record_mentor_document(text, text, text, integer) from public, anon;
grant execute on function public.record_mentor_document(text, text, text, integer) to authenticated;


-- ---------------------------------------------------------------------------
-- 7. clear_mentor_document(type): "Fix now" on a REJECTED signed copy (Mentor PRD M-15).
--    Removes the record so the upload step opens empty. Only a rejected document of the
--    signed-in mentor, only while AmpliNxt asked for changes. The old file is removed from
--    storage by the app (the mentor owns the folder) or by the clean-up job.
-- ---------------------------------------------------------------------------
create function public.clear_mentor_document(p_doc_type text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  if public.my_mentor_status() is distinct from 'changes_requested' then
    raise exception 'not_editable';
  end if;

  delete from public.mentor_documents d
  where d.mentor_id = public.my_mentor_id()
    and d.doc_type = p_doc_type
    and d.status = 'rejected';

  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    raise exception 'not_found';
  end if;
end;
$$;

revoke all on function public.clear_mentor_document(text) from public, anon;
grant execute on function public.clear_mentor_document(text) to authenticated;
