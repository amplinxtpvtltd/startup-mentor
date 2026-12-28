-- ============================================================================
-- 20261228100100_startup_registration.sql
--
-- Startup registration and selection (Startup PRD S-07 to S-10, System Design section 5 "People"
-- and "Programme"). It creates:
--   cohorts, startups, startup_team, startup_documents, applications,
--   application_events (timeline), selection_rounds,
--   the view my_selection_rounds, and the functions a founder calls:
--   save_registration_draft, record_startup_document, submit_registration,
--   confirm_round_attendance.
--
-- Depends on: 20261224100000_foundation.sql (roles, profiles, helpers, write_audit).
--
-- Same rules as the foundation file:
--  1. RLS is ON for every table. No policy = nobody can read it.
--  2. REVOKE the default rights first, then GRANT only what is needed.
--  3. `security definer` functions set `search_path = ''` and use full names.
--  4. The browser never writes these tables directly. It calls the functions below,
--     which check the role and the state, and write the audit row in the same transaction.
--
-- Admin decisions (shortlist, request documents, reject, schedule round, record result,
-- final decision, mark onboarded) are database functions owned by the Superadmin app
-- (production/superadmin/src/lib/applications/*.ts names them `admin_*`). They are added in
-- a later migration with the rest of the admin functions; they are not in this file.
--
-- Error codes: functions raise short codes (e.g. 'not_registering') as the message.
-- The app maps each code to a friendly sentence and never shows raw SQL errors.
--
-- Rollback: restore the pg_dump taken before running, or drop the objects of this file
-- in reverse order (functions, view, tables).
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. cohorts: one intake window of the programme (Superadmin PRD section 6.2).
--    Columns match production/superadmin/src/lib/cohorts.ts.
--    Changes go through admin functions (later migration); the browser only reads.
-- ---------------------------------------------------------------------------
create table public.cohorts (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 80),
  start_date  date not null,                       -- application window opens (IST calendar date)
  end_date    date not null,                       -- application window closes (IST calendar date)
  seats       integer not null check (seats >= 1),
  status      text not null default 'open' check (status in ('open', 'disabled')),
  is_default  boolean not null default false,      -- new applications join the default cohort
  created_by  uuid references public.profiles (id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (start_date < end_date),
  -- A disabled cohort can never be the default one.
  check (not (is_default and status = 'disabled'))
);

-- Cohort names are unique whatever the letter case.
create unique index cohorts_name_unique on public.cohorts (lower(name));
-- At most ONE default cohort (System Design section 5).
create unique index cohorts_one_default on public.cohorts (is_default) where is_default;

create trigger cohorts_set_updated_at
  before update on public.cohorts
  for each row execute function public.set_updated_at();

alter table public.cohorts enable row level security;
revoke all on table public.cohorts from anon, authenticated;
grant select on table public.cohorts to authenticated;

-- Admin roles read cohorts (Super Admin manages them; Reviewers filter applications by cohort).
create policy cohorts_select_admin on public.cohorts
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 2. startups: one row per startup (one founder login per startup in v1).
--
--    access_state decides which pages open (Startup PRD section 2.2). It is NEVER set by
--    the browser: it starts as REGISTERING and is then kept in step with the application
--    status by a trigger (section 6 below).
--
--    While REGISTERING, the wizard answers live in `registration_drafts` (one JSON object per
--    step, so the founder can stop and continue on another device). On submit, the function
--    submit_registration checks them and copies them into the typed columns below, which then
--    carry the database's own length and format checks.
-- ---------------------------------------------------------------------------
create table public.startups (
  id                    uuid primary key default gen_random_uuid(),
  owner_id              uuid not null unique references public.profiles (id) on delete cascade,
  cohort_id             uuid references public.cohorts (id),
  access_state          text not null default 'REGISTERING' check (access_state in (
                          'REGISTERING', 'SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED',
                          'NOT_SELECTED', 'WAITLISTED', 'SELECTED', 'ONBOARDED')),
  ref_id                text unique,                 -- reference ID issued on submit, e.g. AECO-2026-00042

  -- Wizard drafts (steps 1 to 6). Limited in size so nobody can store large blobs here.
  registration_drafts   jsonb not null default '{}'::jsonb
                          check (jsonb_typeof(registration_drafts) = 'object'
                                 and pg_column_size(registration_drafts) <= 200000),
  last_step             smallint not null default 0 check (last_step between 0 and 7),

  -- Step 1: basic details.
  name                  text check (name is null or char_length(name) between 2 and 120),
  founded_year          text check (founded_year is null or founded_year ~ '^(19|20)[0-9]{2}$' or founded_year = 'before-2000'),
  hq_city               text check (hq_city is null or char_length(hq_city) between 2 and 80),
  hq_state              text check (hq_state is null or char_length(hq_state) between 2 and 80),
  website               text check (website is null or (website ~ '^https://' and char_length(website) <= 300)),
  linkedin              text check (linkedin is null or (linkedin ~ '^https://([a-z0-9-]+\.)?linkedin\.com/' and char_length(linkedin) <= 300)),

  -- Step 2 (team size; the people are in startup_team).
  team_size             text check (team_size is null or team_size in ('1-5', '6-10', '11-25', '26-50', '50+')),

  -- Step 3: category, innovation domains, stage, funding stage (keys from src/lib/startup/options.ts).
  category              text check (category is null or char_length(category) between 2 and 60),
  domains               text[] not null default '{}' check (cardinality(domains) <= 8),
  stage                 text check (stage is null or stage in ('idea', 'prototype', 'mvp', 'early-revenue', 'growth')),
  funding               text check (funding is null or char_length(funding) between 2 and 40),

  -- Step 4: business profile (the one-page profile mentors and investors see). Limits = PRD S-07 step 4.
  problem               text check (problem is null or char_length(problem) between 1 and 500),
  solution              text check (solution is null or char_length(solution) between 1 and 500),
  customer              text check (customer is null or char_length(customer) between 1 and 300),
  business_model        text check (business_model is null or char_length(business_model) between 1 and 300),
  traction              text check (traction is null or char_length(traction) between 1 and 500),
  valuation_inr         numeric(18, 0) check (valuation_inr is null or valuation_inr >= 0),   -- optional, rupees
  competitors           text[] not null default '{}' check (cardinality(competitors) <= 10),

  -- Step 6: contact person and consent (DPDP Act 2023: keep the time of consent).
  contact_founder_pos   smallint check (contact_founder_pos is null or contact_founder_pos between 0 and 5),
  consent_share         boolean not null default false,   -- share profile with mentors (required to apply)
  consent_investors     boolean not null default false,
  consent_comms         boolean not null default false,
  consent_newsletter    boolean not null default false,
  consent_at            timestamptz,

  submitted_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  -- Once submitted, the required answers and the reference ID must be present.
  check (access_state = 'REGISTERING' or (
    ref_id is not null and submitted_at is not null and name is not null and category is not null
    and stage is not null and problem is not null and solution is not null and consent_share
  ))
);

create index startups_access_state_idx on public.startups (access_state);
create index startups_cohort_idx on public.startups (cohort_id);

create trigger startups_set_updated_at
  before update on public.startups
  for each row execute function public.set_updated_at();

alter table public.startups enable row level security;
revoke all on table public.startups from anon, authenticated;
grant select on table public.startups to authenticated;

-- The founder reads their own startup.
create policy startups_select_own on public.startups
  for select to authenticated
  using (owner_id = (select auth.uid()));

-- Admin roles read every startup. Mentors and investors NEVER read this table:
-- they get contact-free views in later migrations (System Design section 6).
create policy startups_select_admin on public.startups
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 3. Helpers: the signed-in founder's startup id and access state.
--    Used by policies and functions in this and later files. They return NULL for anyone
--    who is not an active startup account, so a policy using them simply matches nothing.
-- ---------------------------------------------------------------------------
create function public.my_startup_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
  from public.startups s
  where s.owner_id = (select auth.uid())
    and public.auth_role() = 'startup'
$$;

create function public.my_startup_state()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.access_state
  from public.startups s
  where s.owner_id = (select auth.uid())
    and public.auth_role() = 'startup'
$$;

revoke all on function public.my_startup_id()    from public, anon;
revoke all on function public.my_startup_state() from public, anon;
grant execute on function public.my_startup_id()    to authenticated;
grant execute on function public.my_startup_state() to authenticated;


-- ---------------------------------------------------------------------------
-- 4. startup_team: founders and key team members (registration step 2, profile team).
--    Founder 1 is the account holder; their email and mobile come from the verified account.
--    Team members have a name and role only (no contact details).
--    Contact details here are visible to the founder and to admins only, never to mentors.
-- ---------------------------------------------------------------------------
create table public.startup_team (
  id            uuid primary key default gen_random_uuid(),
  startup_id    uuid not null references public.startups (id) on delete cascade,
  kind          text not null check (kind in ('founder', 'member')),
  position      smallint not null check (position between 0 and 9),     -- display order inside its kind
  name          text not null check (char_length(name) between 2 and 80),
  role          text not null check (char_length(role) between 2 and 80),
  email         text check (email is null or (char_length(email) between 3 and 254 and email like '%_@_%')),
  phone         text check (phone is null or phone ~ '^[0-9]{10}$'),    -- 10 digits; +91 is fixed (India)
  linkedin      text check (linkedin is null or (linkedin ~ '^https://([a-z0-9-]+\.)?linkedin\.com/' and char_length(linkedin) <= 300)),
  is_account_holder boolean not null default false,
  created_at    timestamptz not null default now(),
  -- Team members never carry contact details.
  check (kind = 'founder' or (email is null and phone is null and linkedin is null)),
  unique (startup_id, kind, position)
);

-- Exactly one account holder per startup.
create unique index startup_team_one_holder on public.startup_team (startup_id) where is_account_holder;

alter table public.startup_team enable row level security;
revoke all on table public.startup_team from anon, authenticated;
grant select on table public.startup_team to authenticated;

create policy startup_team_select_own on public.startup_team
  for select to authenticated
  using (startup_id = (select public.my_startup_id()));

create policy startup_team_select_admin on public.startup_team
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 5. startup_documents: the five registration documents (step 5) and their check status.
--    Only file metadata is stored here; the file itself is in the private bucket
--    `startup-docs` under the founder's own folder (see the storage migration).
--    A file is served only after the virus scan marks it clean (System Design section 8).
-- ---------------------------------------------------------------------------
create table public.startup_documents (
  id             uuid primary key default gen_random_uuid(),
  startup_id     uuid not null references public.startups (id) on delete cascade,
  doc_type       text not null check (doc_type in ('pitch', 'coi', 'pan', 'gst', 'dpiit')),
  storage_path   text check (storage_path is null or char_length(storage_path) between 3 and 400),
  file_name      text check (file_name is null or char_length(file_name) between 1 and 120),
  size_bytes     integer check (size_bytes is null or size_bytes between 1 and 20971520),   -- 20 MB max
  mime_type      text check (mime_type is null or mime_type in ('application/pdf', 'image/jpeg')),
  status         text not null default 'pending' check (status in ('pending', 'verified', 'rejected', 'missing', 'requested')),
  scan_status    text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected')),
  reject_reason  text check (reject_reason is null or char_length(reject_reason) <= 500),
  requested_note text check (requested_note is null or char_length(requested_note) <= 500),  -- admin asked for it
  verified_by    uuid references public.profiles (id),
  verified_at    timestamptz,
  uploaded_at    timestamptz,
  updated_at     timestamptz not null default now(),
  unique (startup_id, doc_type),
  -- Pitch deck: PDF up to 20 MB. Company documents: PDF or JPEG up to 10 MB (PRD S-07 step 5).
  check (doc_type <> 'pitch' or mime_type is null or mime_type = 'application/pdf'),
  check (doc_type = 'pitch' or size_bytes is null or size_bytes <= 10485760),
  -- A file row has all three file fields, or none (document requested / missing).
  check ((storage_path is null) = (file_name is null) and (file_name is null) = (size_bytes is null))
);

create trigger startup_documents_set_updated_at
  before update on public.startup_documents
  for each row execute function public.set_updated_at();

alter table public.startup_documents enable row level security;
revoke all on table public.startup_documents from anon, authenticated;
grant select on table public.startup_documents to authenticated;

create policy startup_documents_select_own on public.startup_documents
  for select to authenticated
  using (startup_id = (select public.my_startup_id()));

create policy startup_documents_select_admin on public.startup_documents
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 6. applications: one application of a startup to a cohort (System Design section 5).
--    Status words match production/superadmin/src/lib/status.ts (ReviewStatus).
--    A not-selected startup may apply again to a later cohort after `reapply_at`,
--    so the unique rule is per startup AND cohort.
-- ---------------------------------------------------------------------------
create table public.applications (
  id               uuid primary key default gen_random_uuid(),
  startup_id       uuid not null references public.startups (id) on delete cascade,
  cohort_id        uuid not null references public.cohorts (id),
  status           text not null default 'submitted' check (status in (
                     'submitted', 'under_review', 'documents_requested', 'shortlisted',
                     'selected', 'waitlisted', 'not_selected', 'rejected', 'onboarded')),
  documents_note   text check (documents_note is null or char_length(documents_note) <= 500),  -- shown in the "documents requested" banner
  reject_reason    text check (reject_reason is null or char_length(reject_reason) between 5 and 500),
  decision         text check (decision is null or decision in ('selected', 'waitlisted', 'not_selected')),
  decision_reason  text check (decision_reason is null or char_length(decision_reason) between 5 and 500),
  reapply_at       date,                          -- not selected: earliest date to apply again
  decided_by       uuid references public.profiles (id),
  decided_at       timestamptz,
  submitted_at     timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (startup_id, cohort_id),
  -- Rejected needs a reason. Not selected needs a reason and a re-apply date (re-checked in SQL, PRD S-10).
  check (status <> 'rejected' or reject_reason is not null),
  check (decision is distinct from 'not_selected' or (decision_reason is not null and reapply_at is not null)),
  -- A decision always records who made it and when.
  check ((decision is null) = (decided_at is null))
);

create index applications_cohort_status_idx on public.applications (cohort_id, status);
create index applications_startup_idx on public.applications (startup_id, submitted_at desc);

create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

alter table public.applications enable row level security;
revoke all on table public.applications from anon, authenticated;
grant select on table public.applications to authenticated;

create policy applications_select_own on public.applications
  for select to authenticated
  using (startup_id = (select public.my_startup_id()));

create policy applications_select_admin on public.applications
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 7. application_events: the status history shown as the timeline on
--    "Application & Selection" (Startup PRD S-10). Written ONLY by the trigger below,
--    so every status change is recorded, whoever made it.
-- ---------------------------------------------------------------------------
create table public.application_events (
  id              bigint generated always as identity primary key,
  application_id  uuid not null references public.applications (id) on delete cascade,
  status          text not null,
  at              timestamptz not null default now(),
  actor_id        uuid                                   -- NULL for system jobs
);

create index application_events_app_idx on public.application_events (application_id, at);

alter table public.application_events enable row level security;
revoke all on table public.application_events from anon, authenticated;
grant select on table public.application_events to authenticated;

create policy application_events_select_own on public.application_events
  for select to authenticated
  using (application_id in (
    select a.id from public.applications a where a.startup_id = (select public.my_startup_id())
  ));

create policy application_events_select_admin on public.application_events
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 8. Trigger: whenever an application is created or its status changes,
--    (a) add a timeline row, and
--    (b) move the startup's access_state to match, so pages lock and unlock from ONE place.
--    Mapping (Startup PRD section 2.2):
--      submitted                         -> SUBMITTED
--      under_review, documents_requested -> UNDER_REVIEW
--      shortlisted                       -> SHORTLISTED
--      selected                          -> SELECTED
--      waitlisted                        -> WAITLISTED
--      not_selected, rejected            -> NOT_SELECTED
--      onboarded                         -> ONBOARDED
-- ---------------------------------------------------------------------------
create function public.applications_after_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Only react to a new row or a real status change (not to note edits).
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  end if;

  insert into public.application_events (application_id, status, actor_id)
  values (new.id, new.status, (select auth.uid()));

  update public.startups s
  set access_state = case new.status
        when 'submitted'           then 'SUBMITTED'
        when 'under_review'        then 'UNDER_REVIEW'
        when 'documents_requested' then 'UNDER_REVIEW'
        when 'shortlisted'         then 'SHORTLISTED'
        when 'selected'            then 'SELECTED'
        when 'waitlisted'          then 'WAITLISTED'
        when 'not_selected'        then 'NOT_SELECTED'
        when 'rejected'            then 'NOT_SELECTED'
        when 'onboarded'           then 'ONBOARDED'
      end
  where s.id = new.startup_id;

  return new;
end;
$$;

revoke all on function public.applications_after_status() from public, anon, authenticated;

create trigger applications_status_sync
  after insert or update of status on public.applications
  for each row execute function public.applications_after_status();


-- ---------------------------------------------------------------------------
-- 9. selection_rounds: the Primary and Secondary rounds of an application.
--    The startup does NOT read this table directly, because the meeting link must stay
--    hidden until 15 minutes before the start (Startup PRD S-10). It reads the view
--    my_selection_rounds (section 10) instead. Admins read the table.
-- ---------------------------------------------------------------------------
create table public.selection_rounds (
  id                      uuid primary key default gen_random_uuid(),
  application_id          uuid not null references public.applications (id) on delete cascade,
  round                   text not null check (round in ('primary', 'secondary')),
  status                  text not null default 'not_scheduled' check (status in ('not_scheduled', 'scheduled', 'attended')),
  starts_at               timestamptz,
  duration_minutes        smallint check (duration_minutes is null or duration_minutes between 15 and 180),
  meeting_link            text check (meeting_link is null or (meeting_link ~ '^https://' and char_length(meeting_link) <= 500)),
  result                  text check (result is null or result in ('qualified', 'not_qualified')),
  result_note             text check (result_note is null or char_length(result_note) <= 500),
  attendance_confirmed_at timestamptz,            -- the startup pressed "I will attend"
  scheduled_by            uuid references public.profiles (id),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (application_id, round),
  -- A scheduled round always has a start time and a length.
  check (status = 'not_scheduled' or (starts_at is not null and duration_minutes is not null)),
  -- A result can only exist once the round was attended.
  check (result is null or status = 'attended')
);

create trigger selection_rounds_set_updated_at
  before update on public.selection_rounds
  for each row execute function public.set_updated_at();

alter table public.selection_rounds enable row level security;
revoke all on table public.selection_rounds from anon, authenticated;
grant select on table public.selection_rounds to authenticated;

create policy selection_rounds_select_admin on public.selection_rounds
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 10. my_selection_rounds: the signed-in founder's rounds, with the meeting link only
--     from 15 minutes before the start until the end (Startup PRD S-10).
--
--     Why a view with owner rights (security_invoker off): the founder has no read right on
--     selection_rounds, so the view itself must read it. The WHERE clause limits it to the
--     founder's own rows, and security_barrier stops a crafted filter from peeking at other
--     rows. Same pattern is used for every contact-free / time-limited view in this project.
-- ---------------------------------------------------------------------------
create view public.my_selection_rounds
with (security_barrier = true)
as
select
  r.id,
  r.application_id,
  r.round,
  r.status,
  r.starts_at,
  r.duration_minutes,
  case
    when r.status = 'scheduled'
     and now() >= r.starts_at - interval '15 minutes'
     and now() <= r.starts_at + make_interval(mins => r.duration_minutes)
    then r.meeting_link
  end as meeting_link,
  r.result,
  r.result_note,
  r.attendance_confirmed_at
from public.selection_rounds r
join public.applications a on a.id = r.application_id
where a.startup_id = (select public.my_startup_id());

revoke all on table public.my_selection_rounds from anon, authenticated;
grant select on table public.my_selection_rounds to authenticated;


-- ---------------------------------------------------------------------------
-- 11. save_registration_draft(step, data): autosave of one wizard step (Startup PRD S-07).
--     - Only an active startup account in state REGISTERING may save.
--     - The first save creates the founder's startups row (owner = the signed-in person),
--       so a founder can never create a row for someone else.
--     - `data` must be a JSON object. Its fields are checked in full at submit time.
-- ---------------------------------------------------------------------------
create function public.save_registration_draft(p_step smallint, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_state text;
begin
  if public.auth_role() is distinct from 'startup' then
    raise exception 'not_a_startup';
  end if;
  if p_step is null or p_step not between 1 and 6 then
    raise exception 'invalid_step';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'invalid_draft';
  end if;

  -- Create the startup row on the first save (one per founder: owner_id is unique).
  insert into public.startups (owner_id)
  values (v_uid)
  on conflict (owner_id) do nothing;

  -- Lock the row so two tabs saving at once cannot overwrite each other half-way.
  select s.access_state into v_state
  from public.startups s
  where s.owner_id = v_uid
  for update;

  if v_state <> 'REGISTERING' then
    raise exception 'not_registering';   -- after submit, answers change only through the profile flow
  end if;

  update public.startups s
  set registration_drafts = s.registration_drafts || jsonb_build_object('step' || p_step, p_data),
      last_step = greatest(s.last_step, p_step)
  where s.owner_id = v_uid;
end;
$$;

revoke all on function public.save_registration_draft(smallint, jsonb) from public, anon;
grant execute on function public.save_registration_draft(smallint, jsonb) to authenticated;


-- ---------------------------------------------------------------------------
-- 12. record_startup_document(type, path, name, size, mime): saves the metadata of a file the
--     founder just uploaded to the private bucket `startup-docs` during registration.
--     - The path must sit inside the founder's own folder ("<user id>/..."), so nobody can
--       point a record at someone else's file.
--     - A new upload replaces the old record and waits for a fresh virus scan.
--     After submit, documents change only through the profile flow (needs approval).
-- ---------------------------------------------------------------------------
create function public.record_startup_document(
  p_doc_type text,
  p_path     text,
  p_name     text,
  p_size     integer,
  p_mime     text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := (select auth.uid());
  v_startup_id uuid;
  v_state      text;
begin
  if public.auth_role() is distinct from 'startup' then
    raise exception 'not_a_startup';
  end if;
  -- The file must be in the founder's own folder of the bucket.
  if p_path is null or split_part(p_path, '/', 1) <> v_uid::text then
    raise exception 'invalid_path';
  end if;

  select s.id, s.access_state into v_startup_id, v_state
  from public.startups s
  where s.owner_id = v_uid
  for update;

  if v_startup_id is null then
    raise exception 'no_startup';
  end if;
  if v_state <> 'REGISTERING' then
    raise exception 'not_registering';
  end if;

  -- Table checks re-validate the type, the size limit per document and the name length.
  insert into public.startup_documents
    (startup_id, doc_type, storage_path, file_name, size_bytes, mime_type, status, scan_status, uploaded_at)
  values
    (v_startup_id, p_doc_type, p_path, left(p_name, 120), p_size, p_mime, 'pending', 'pending', now())
  on conflict (startup_id, doc_type) do update
    set storage_path = excluded.storage_path,
        file_name    = excluded.file_name,
        size_bytes   = excluded.size_bytes,
        mime_type    = excluded.mime_type,
        status       = 'pending',
        scan_status  = 'pending',
        uploaded_at  = now();
end;
$$;

revoke all on function public.record_startup_document(text, text, text, integer, text) from public, anon;
grant execute on function public.record_startup_document(text, text, text, integer, text) to authenticated;


-- ---------------------------------------------------------------------------
-- 13. submit_registration(): sends the application (Startup PRD S-07 -> S-08).
--     In ONE transaction it:
--       1. checks the founder is REGISTERING and every mandatory answer and document is there,
--       2. copies the drafts into the typed columns (the table checks re-validate lengths,
--          https links and allowed values; a bad value stops the whole submit),
--       3. writes the team (founder 1 = the account holder, with the VERIFIED email/phone),
--       4. joins the default open cohort and issues the reference ID,
--       5. creates the application (the trigger moves access_state to SUBMITTED),
--       6. writes the audit row.
--     The receipt email is sent by the notification worker, not here.
--     Returns the reference ID and the submit time for the "Application submitted" screen.
-- ---------------------------------------------------------------------------
create sequence public.startup_ref_seq;
revoke all on sequence public.startup_ref_seq from public, anon, authenticated;

create function public.submit_registration()
returns table (ref_id text, submitted_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
-- The output names above equal table column names; tell PL/pgSQL to read bare names as columns.
#variable_conflict use_column
declare
  v_uid        uuid := (select auth.uid());
  v_startup    public.startups%rowtype;
  v_profile    public.profiles%rowtype;
  v_cohort_id  uuid;
  v_d          jsonb;
  v_founders   jsonb;
  v_members    jsonb;
  v_ref        text;
  v_now        timestamptz := now();
  v_contact    smallint;
  i            integer;
begin
  if public.auth_role() is distinct from 'startup' then
    raise exception 'not_a_startup';
  end if;

  select * into v_startup from public.startups s where s.owner_id = v_uid for update;
  if v_startup.id is null then
    raise exception 'no_startup';
  end if;
  if v_startup.access_state <> 'REGISTERING' then
    raise exception 'already_submitted';
  end if;

  select * into v_profile from public.profiles p where p.id = v_uid;
  v_d := v_startup.registration_drafts;

  -- Step 2: founders (1 to 6) and members (0 to 10).
  v_founders := coalesce(v_d #> '{step2,founders}', '[]'::jsonb);
  v_members  := coalesce(v_d #> '{step2,members}', '[]'::jsonb);
  if jsonb_typeof(v_founders) <> 'array' or jsonb_array_length(v_founders) not between 1 and 6 then
    raise exception 'invalid_founders';
  end if;
  if jsonb_typeof(v_members) <> 'array' or jsonb_array_length(v_members) > 10 then
    raise exception 'invalid_members';
  end if;

  -- Step 5: the three required documents must be uploaded.
  if (select count(*) from public.startup_documents d
       where d.startup_id = v_startup.id
         and d.doc_type in ('pitch', 'coi', 'pan')
         and d.storage_path is not null) < 3 then
    raise exception 'missing_documents';
  end if;

  -- Step 6: sharing with mentors is required to apply; the contact person must be a listed founder.
  if coalesce((v_d #>> '{step6,consentShare}')::boolean, false) is not true then
    raise exception 'consent_required';
  end if;
  v_contact := nullif(v_d #>> '{step6,contactPerson}', '')::smallint;
  if v_contact is null or v_contact >= jsonb_array_length(v_founders) then
    raise exception 'invalid_contact_person';
  end if;

  -- The default cohort must be open, with today inside its application window (IST).
  select c.id into v_cohort_id
  from public.cohorts c
  where c.is_default
    and c.status = 'open'
    and (v_now at time zone 'Asia/Kolkata')::date between c.start_date and c.end_date;
  if v_cohort_id is null then
    raise exception 'no_open_cohort';
  end if;

  v_ref := 'AECO-' || to_char(v_now at time zone 'Asia/Kolkata', 'YYYY') || '-'
           || lpad(nextval('public.startup_ref_seq')::text, 5, '0');

  -- Copy the answers into the typed columns. nullif(trim(...), '') turns blanks into NULL,
  -- so the row check above (required fields once submitted) catches anything missing.
  update public.startups s set
    name                = nullif(trim(v_d #>> '{step1,startupName}'), ''),
    founded_year        = nullif(trim(v_d #>> '{step1,foundedYear}'), ''),
    hq_city             = nullif(trim(v_d #>> '{step1,hqCity}'), ''),
    hq_state            = nullif(trim(v_d #>> '{step1,hqState}'), ''),
    website             = nullif(trim(v_d #>> '{step1,website}'), ''),
    linkedin            = nullif(trim(v_d #>> '{step1,linkedin}'), ''),
    team_size           = nullif(trim(v_d #>> '{step2,teamSize}'), ''),
    category            = nullif(trim(v_d #>> '{step3,category}'), ''),
    domains             = coalesce(array(select jsonb_array_elements_text(coalesce(v_d #> '{step3,domains}', '[]'::jsonb))), '{}'),
    stage               = nullif(trim(v_d #>> '{step3,stage}'), ''),
    funding             = nullif(trim(v_d #>> '{step3,funding}'), ''),
    problem             = nullif(trim(v_d #>> '{step4,problem}'), ''),
    solution            = nullif(trim(v_d #>> '{step4,solution}'), ''),
    customer            = nullif(trim(v_d #>> '{step4,customer}'), ''),
    business_model      = nullif(trim(v_d #>> '{step4,model}'), ''),
    traction            = nullif(trim(v_d #>> '{step4,traction}'), ''),
    valuation_inr       = nullif(regexp_replace(coalesce(v_d #>> '{step4,valuation}', ''), '[^0-9]', '', 'g'), '')::numeric,
    competitors         = coalesce(array(select jsonb_array_elements_text(coalesce(v_d #> '{step4,competitors}', '[]'::jsonb))), '{}'),
    contact_founder_pos = v_contact,
    consent_share       = true,
    consent_investors   = coalesce((v_d #>> '{step6,consentInvestors}')::boolean, false),
    consent_comms       = coalesce((v_d #>> '{step6,consentComms}')::boolean, false),
    consent_newsletter  = coalesce((v_d #>> '{step6,consentNewsletter}')::boolean, false),
    consent_at          = v_now,
    cohort_id           = v_cohort_id,
    ref_id              = v_ref,
    submitted_at        = v_now,
    last_step           = 7,
    access_state        = 'SUBMITTED'
  where s.id = v_startup.id;

  -- Team: replace whatever was there. Founder 1 (position 0) uses the VERIFIED account email and
  -- phone, never the values typed in the draft (PRD S-07 step 2: locked on founder 1).
  delete from public.startup_team t where t.startup_id = v_startup.id;
  for i in 0 .. jsonb_array_length(v_founders) - 1 loop
    insert into public.startup_team (startup_id, kind, position, name, role, email, phone, linkedin, is_account_holder)
    values (
      v_startup.id, 'founder', i,
      trim(v_founders -> i ->> 'name'),
      trim(v_founders -> i ->> 'role'),
      case when i = 0 then v_profile.email else nullif(trim(v_founders -> i ->> 'email'), '') end,
      case when i = 0 then right(regexp_replace(coalesce(v_profile.phone, ''), '[^0-9]', '', 'g'), 10)
           else nullif(regexp_replace(coalesce(v_founders -> i ->> 'phone', ''), '[^0-9]', '', 'g'), '') end,
      nullif(trim(v_founders -> i ->> 'linkedin'), ''),
      i = 0
    );
  end loop;
  if jsonb_array_length(v_members) > 0 then
    for i in 0 .. jsonb_array_length(v_members) - 1 loop
      insert into public.startup_team (startup_id, kind, position, name, role)
      values (v_startup.id, 'member', i, trim(v_members -> i ->> 'name'), trim(v_members -> i ->> 'role'));
    end loop;
  end if;

  -- The application. Its insert trigger records the timeline row and confirms SUBMITTED.
  insert into public.applications (startup_id, cohort_id, status, submitted_at)
  values (v_startup.id, v_cohort_id, 'submitted', v_now);

  perform public.write_audit('application.submitted', 'startups', v_startup.id::text,
                             jsonb_build_object('ref_id', v_ref, 'cohort_id', v_cohort_id));

  return query select v_ref, v_now;
end;
$$;

revoke all on function public.submit_registration() from public, anon;
grant execute on function public.submit_registration() to authenticated;


-- ---------------------------------------------------------------------------
-- 14. confirm_round_attendance(round): "I will attend" on a scheduled round (Startup PRD S-10).
--     Only for the founder's own round, only while it is scheduled and has not started.
-- ---------------------------------------------------------------------------
create function public.confirm_round_attendance(p_round_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_round public.selection_rounds%rowtype;
begin
  if public.auth_role() is distinct from 'startup' then
    raise exception 'not_a_startup';
  end if;

  select r.* into v_round
  from public.selection_rounds r
  join public.applications a on a.id = r.application_id
  where r.id = p_round_id
    and a.startup_id = public.my_startup_id()
  for update of r;

  if v_round.id is null then
    raise exception 'not_found';                 -- not this founder's round (or no such round)
  end if;
  if v_round.status <> 'scheduled' or v_round.starts_at <= now() then
    raise exception 'not_confirmable';
  end if;

  update public.selection_rounds r
  set attendance_confirmed_at = coalesce(r.attendance_confirmed_at, now())
  where r.id = p_round_id;

  perform public.write_audit('round.attendance_confirmed', 'selection_rounds', p_round_id::text, '{}'::jsonb);
end;
$$;

revoke all on function public.confirm_round_attendance(uuid) from public, anon;
grant execute on function public.confirm_round_attendance(uuid) to authenticated;
