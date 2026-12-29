-- ============================================================================
-- 20261229170000_mentor_portal_gaps.sql
--
-- What the Mentor portal needs and the earlier migrations did not have (Mentor PRD M-09 to M-29):
--   1. set_mentor_photo            the optional profile photo of onboarding step 1
--   2. mentor_agreement_templates  the blank NDA and MoA a new mentor downloads
--   3. my_startup_deck             the pitch deck of a startup the mentor works with now
--   4. startups_for_mentors        traction and founders only for assigned startups (M-29)
--   5. mentor_sessions             the mentor's sessions; the meeting link opens 15 minutes before
--   6. submit_mentor_onboarding    also phone and name of invited mentors, and stricter checks
--   7. save_mentor_profile         choosing the live value again takes a waiting request back
--   8. save_session_notes          active mentors only, 2,000 characters of plain text
--   9. triggers                    bell note for AmpliNxt; no changes after the association ended
--
-- Depends on: foundation, startup_registration, mentors, requests_mentoring, storage, admin_access
--   (notify_user, notify_team).
-- Rollback: drop the triggers, their two functions, set_mentor_photo, my_startup_deck, the policy
--   startup_docs_select_mentor, can_read_startup_deck, admin_add_mentor_template, the policy
--   mentor_docs_insert_templates_admin, the view mentor_sessions and the table
--   mentor_agreement_templates. Create the policy sessions_select_mentor again, and run the CREATE
--   statements of startups_for_mentors, submit_mentor_onboarding, save_mentor_profile and
--   save_session_notes from 20261228100300 as CREATE OR REPLACE. No existing data is changed here.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. set_mentor_photo(path): saves the photo the mentor just uploaded to the private bucket `photos`,
--    or removes it (NULL). Returns the path of the previous photo, so the app can delete that file.
-- ---------------------------------------------------------------------------
create function public.set_mentor_photo(p_path text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_old text;
  v_status text;
begin
  if public.auth_role() is distinct from 'mentor' then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  -- The file must really be there, in the mentor's own folder.
  if p_path is not null and (
    split_part(p_path, '/', 1) <> v_uid::text
    or not exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = p_path)
  ) then
    raise exception 'invalid_path';
  end if;

  -- The photo can be the first thing a new mentor saves.
  insert into public.mentors (profile_id, added_by)
  values (v_uid, 'self')
  on conflict (profile_id) do nothing;

  select m.status, m.photo_path into v_status, v_old
  from public.mentors m
  where m.profile_id = v_uid
  for update;
  if v_status not in ('onboarding', 'changes_requested', 'active') then
    raise exception 'not_editable';
  end if;

  update public.mentors m set photo_path = p_path where m.profile_id = v_uid;
  perform public.write_audit('mentor.photo_saved', 'profiles', v_uid::text,
                             jsonb_build_object('summary', case when p_path is null then 'Photo removed' else 'Photo saved' end));
  return v_old;
end;
$$;

revoke all on function public.set_mentor_photo(text) from public, anon;
grant execute on function public.set_mentor_photo(text) to authenticated;


-- ---------------------------------------------------------------------------
-- 2. mentor_agreement_templates: the blank NDA and MoA, one row per version. Mentors get the newest.
--    The file goes to the private bucket `mentor-docs`, folder "templates/" (the storage policy
--    mentor_docs_select_templates already lets mentors read it). AmpliNxt adds a version in Superadmin →
--    Mentors → Approve → "Upload document templates".
-- ---------------------------------------------------------------------------
create table public.mentor_agreement_templates (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('nda', 'moa')),
  version       integer not null check (version >= 1),
  storage_path  text not null check (storage_path like 'templates/%' and char_length(storage_path) <= 400),
  file_name     text not null check (char_length(file_name) between 1 and 120),
  scan_status   text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected')),
  created_by    uuid references public.profiles (id),
  created_at    timestamptz not null default now(),
  unique (kind, version)
);

alter table public.mentor_agreement_templates enable row level security;
revoke all on table public.mentor_agreement_templates from anon, authenticated;
grant select on table public.mentor_agreement_templates to authenticated;

create policy mentor_agreement_templates_select_mentor on public.mentor_agreement_templates
  for select to authenticated
  using ((select public.auth_role()) = 'mentor');

create policy mentor_agreement_templates_select_admin on public.mentor_agreement_templates
  for select to authenticated
  using ((select public.can_review()));

create policy mentor_docs_insert_templates_admin on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'mentor-docs'
    and (storage.foldername(name))[1] = 'templates'
    and (select public.can_review())
  );

-- A new version of a blank document. The caller uploaded the file to the bucket just before.
create function public.admin_add_mentor_template(p_kind text, p_path text, p_file_name text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
begin
  perform public.require_reviewer();
  if not exists (select 1 from storage.objects o where o.bucket_id = 'mentor-docs' and o.name = p_path and p_path like 'templates/%') then
    raise exception 'file_missing';
  end if;
  perform pg_advisory_xact_lock(hashtext('aeco.mentor_template'));   -- two uploads at once get two numbers
  select coalesce(max(t.version), 0) + 1 into v_version from public.mentor_agreement_templates t where t.kind = p_kind;
  insert into public.mentor_agreement_templates (kind, version, storage_path, file_name, created_by)
  values (p_kind, v_version, p_path, p_file_name, (select auth.uid()));
  perform public.write_audit('mentor.template_added', 'mentor_agreement_templates', p_kind || '-v' || v_version,
    jsonb_build_object('summary', upper(p_kind) || ', version ' || v_version));
  return v_version;
end;
$$;

revoke all on function public.admin_add_mentor_template(text, text, text) from public, anon;
grant execute on function public.admin_add_mentor_template(text, text, text) to authenticated;


-- ---------------------------------------------------------------------------
-- 3. Pitch deck of an assigned startup (M-18). Only while the mentor is active and the assignment is
--    running: after it ended the mentor keeps the summary, not the file.
-- ---------------------------------------------------------------------------
create function public.my_startup_deck(p_assignment_id uuid)
returns table (storage_path text, file_name text, size_bytes integer, uploaded_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select d.storage_path, d.file_name, d.size_bytes, coalesce(d.uploaded_at, d.updated_at)
  from public.mentor_assignments a
  join public.startup_documents d on d.startup_id = a.startup_id and d.doc_type = 'pitch'
  where a.id = p_assignment_id
    and a.mentor_id = public.my_mentor_id()
    and a.status <> 'ended'
    and public.my_mentor_status() = 'active'
    and d.storage_path is not null
    and d.scan_status <> 'infected'
$$;

revoke all on function public.my_startup_deck(uuid) from public, anon;
grant execute on function public.my_startup_deck(uuid) to authenticated;

-- Used by the storage policy below. A policy runs with the caller's rights and mentors cannot read
-- startup_documents, so a definer function looks the file up. Same rules as my_startup_deck.
create function public.can_read_startup_deck(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.startup_documents d
    join public.mentor_assignments a on a.startup_id = d.startup_id
    where d.storage_path = p_path
      and d.doc_type = 'pitch'
      and d.scan_status <> 'infected'
      and a.mentor_id = public.my_mentor_id()
      and a.status <> 'ended'
      and public.my_mentor_status() = 'active'
  )
$$;

revoke all on function public.can_read_startup_deck(text) from public, anon;
grant execute on function public.can_read_startup_deck(text) to authenticated;

create policy startup_docs_select_mentor on storage.objects
  for select to authenticated
  using (bucket_id = 'startup-docs' and public.can_read_startup_deck(name));


-- ---------------------------------------------------------------------------
-- 4. startups_for_mentors: same rows and columns as before, but traction and founders are empty until
--    AmpliNxt assigned the startup to this mentor (M-29 "Shared after assignment").
-- ---------------------------------------------------------------------------
create or replace view public.startups_for_mentors
with (security_barrier = true)
as
select
  st.id,
  st.name,
  st.category,
  st.stage,
  st.hq_city as city,
  st.domains,
  st.problem,
  st.solution,
  st.customer,
  case when mine.assigned then st.traction end as traction,
  st.submitted_at as added_at,
  case when mine.assigned then (
    select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'role', t.role) order by t.position), '[]'::jsonb)
    from public.startup_team t
    where t.startup_id = st.id and t.kind = 'founder'
  ) else '[]'::jsonb end as founders,
  mine.assigned
from public.startups st
cross join lateral (
  select exists (
    select 1 from public.mentor_assignments a
    where a.startup_id = st.id and a.mentor_id = (select public.my_mentor_id())
  ) as assigned
) mine
where (select public.my_mentor_id()) is not null
  and (
    -- Directory: active mentors see onboarded startups that agreed to share.
    ((select public.my_mentor_status()) = 'active' and st.access_state = 'ONBOARDED' and st.consent_share)
    -- Assigned: any assignment of this mentor, running or ended.
    or mine.assigned
  );


-- ---------------------------------------------------------------------------
-- 5. mentor_sessions: the signed-in mentor's sessions. Like startup_sessions, the meeting link is given
--    only from 15 minutes before the start until the end; `link_added` says whether there is one.
--    Mentors no longer read the table itself, because that would show the link at any time.
-- ---------------------------------------------------------------------------
create view public.mentor_sessions
with (security_barrier = true)
as
select
  s.id,
  s.assignment_id,
  a.startup_id,
  s.topic,
  s.starts_at,
  s.duration_minutes,
  s.status,
  s.cancel_reason,
  s.cancelled_at,
  s.meeting_link is not null as link_added,
  case
    when s.status = 'scheduled'
     and now() >= s.starts_at - interval '15 minutes'
     and now() <= s.starts_at + make_interval(mins => s.duration_minutes)
    then s.meeting_link
  end as meeting_link
from public.sessions s
join public.mentor_assignments a on a.id = s.assignment_id
where a.mentor_id = (select public.my_mentor_id());

revoke all on table public.mentor_sessions from anon, authenticated;
grant select on table public.mentor_sessions to authenticated;

drop policy sessions_select_mentor on public.sessions;


-- ---------------------------------------------------------------------------
-- 6. submit_mentor_onboarding(): as in requests_mentoring, plus:
--    - the phone from step 1, but only when the account has none (invited mentors typed no phone);
--    - the name from step 1 is required (an invited account starts with a placeholder name);
--    - "other" is only the tick box that opens the free-text domains, so it is not stored as a domain;
--    - at least one domain, and AmpliNxt's old note is cleared when the mentor sends it again.
-- ---------------------------------------------------------------------------
create or replace function public.submit_mentor_onboarding()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_mentor  public.mentors%rowtype;
  v_d       jsonb;
  v_name    text;
  v_phone   text;
  v_domains text[];
  v_other   text[] := '{}';
  v_skills  text[];
  v_stages  text[];
  v_req_id  uuid;
begin
  if public.auth_role() is distinct from 'mentor' then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  select * into v_mentor from public.mentors m where m.profile_id = v_uid for update;
  if v_mentor.id is null then
    raise exception 'no_mentor';
  end if;
  if v_mentor.status not in ('onboarding', 'changes_requested') then
    raise exception 'not_editable';
  end if;
  v_d := v_mentor.onboarding_drafts;

  -- Step 5: the mentor confirmed signing both agreements.
  if coalesce(v_d #>> '{step5,signed}', '') <> 'true' then
    raise exception 'not_signed';
  end if;
  -- Step 6 (file step7): both signed copies are uploaded and not rejected.
  if (select count(*) from public.mentor_documents d
       where d.mentor_id = v_mentor.id and d.status <> 'rejected') < 2 then
    raise exception 'missing_documents';
  end if;

  -- Step 1: name and phone live on the profile row.
  v_name := btrim(coalesce(v_d #>> '{step1,fullName}', ''));
  if char_length(v_name) not between 2 and 100 then
    raise exception 'name_missing';
  end if;
  select p.phone into v_phone from public.profiles p where p.id = v_uid for update;
  if v_phone is null then
    -- "+91" and "98765 43210" become "+919876543210". Same rule as isValidPhone in the app.
    v_phone := coalesce(v_d #>> '{step1,phoneCountry}', '')
               || regexp_replace(coalesce(v_d #>> '{step1,phone}', ''), '[^0-9]', '', 'g');
    if v_phone !~ '^(\+91[6-9][0-9]{9}|\+(971|65|44|1)[0-9]{6,14})$' then
      raise exception 'phone_missing';
    end if;
  end if;
  update public.profiles p set full_name = v_name, phone = v_phone where p.id = v_uid;

  -- Step 3: lists.
  select coalesce(array_agg(x.v), '{}') into v_domains
  from jsonb_array_elements_text(coalesce(v_d #> '{step3,domains}', '[]'::jsonb)) x (v)
  where x.v <> 'other';
  if coalesce(v_d #> '{step3,domains}', '[]'::jsonb) ? 'other' then
    select coalesce(array_agg(x.v), '{}') into v_other
    from jsonb_array_elements_text(coalesce(v_d #> '{step3,otherDomains}', '[]'::jsonb)) x (v);
  end if;
  select coalesce(array_agg(x.v), '{}') into v_skills
  from jsonb_array_elements_text(coalesce(v_d #> '{step3,skills}', '[]'::jsonb)) x (v);
  select coalesce(array_agg(x.v), '{}') into v_stages
  from jsonb_array_elements_text(coalesce(v_d #> '{step3,stages}', '[]'::jsonb)) x (v);
  if cardinality(v_domains) + cardinality(v_other) < 1 then
    raise exception 'domain_missing';
  end if;
  if exists (select 1 from unnest(v_domains || v_other || v_skills || v_stages) t (v) where char_length(t.v) not between 1 and 60) then
    raise exception 'invalid_list';
  end if;

  -- Copy the answers. The column checks and the "profile complete" check validate every value.
  update public.mentors m set
    city          = nullif(btrim(v_d #>> '{step1,city}'), ''),
    state         = nullif(btrim(v_d #>> '{step1,state}'), ''),
    linkedin      = nullif(btrim(v_d #>> '{step1,linkedin}'), ''),
    designation   = nullif(btrim(v_d #>> '{step2,designation}'), ''),
    organisation  = nullif(btrim(v_d #>> '{step2,organisation}'), ''),
    experience    = nullif(btrim(v_d #>> '{step2,experience}'), ''),
    bio           = nullif(btrim(v_d #>> '{step2,bio}'), ''),
    domains       = v_domains,
    other_domains = v_other,
    skills        = v_skills,
    stages        = v_stages,
    status        = 'pending_approval',
    submitted_at  = now(),
    review_note   = null,
    change_items  = '[]'::jsonb
  where m.id = v_mentor.id;

  -- The trigger of section 9 tells AmpliNxt.
  insert into public.requests (type, sender_id, sender_role, mentor_id)
  values ('mentor_onboarding', v_uid, 'mentor', v_mentor.id)
  returning id into v_req_id;

  perform public.write_audit('mentor.onboarding_submitted', 'mentors', v_mentor.id::text,
                             jsonb_build_object('summary', v_name, 'request_id', v_req_id));
end;
$$;


-- ---------------------------------------------------------------------------
-- 7. save_mentor_profile(profile): as in requests_mentoring, but a waiting request
--    - is taken back when the mentor chooses the live value again (M-26);
--    - stays as it is when its value did not change (before, every save opened a new request).
--    Returns only the fields that were newly sent for approval.
-- ---------------------------------------------------------------------------
create or replace function public.save_mentor_profile(p_profile jsonb)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_mentor    public.mentors%rowtype;
  v_asked     text[] := '{}';
  v_name      text;
  v_domains   text[];
  v_new_org   text;
  v_new_model text;
  v_new_note  text;
  v_waiting   jsonb;
begin
  if public.auth_role() is distinct from 'mentor' then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then
    raise exception 'invalid_profile';
  end if;

  select * into v_mentor from public.mentors m where m.profile_id = v_uid for update;
  if v_mentor.id is null or v_mentor.status <> 'active' then
    raise exception 'not_editable';
  end if;

  -- Capacity may not drop below the startups the mentor is mentoring now.
  if coalesce(nullif(p_profile ->> 'startups', '')::smallint, v_mentor.capacity) < (
    select count(*) from public.mentor_assignments a where a.mentor_id = v_mentor.id and a.status <> 'ended') then
    raise exception 'capacity_below_current';
  end if;

  v_name := btrim(coalesce(p_profile ->> 'fullName', ''));
  if char_length(v_name) not between 2 and 100 then
    raise exception 'invalid_profile';
  end if;
  update public.profiles p set full_name = v_name where p.id = v_uid;

  select coalesce(array_agg(x.v), '{}') into v_domains
  from jsonb_array_elements_text(coalesce(p_profile -> 'domains', '[]'::jsonb)) x (v)
  where x.v <> 'other';
  if cardinality(v_domains) + cardinality(v_mentor.other_domains) < 1 then
    raise exception 'invalid_profile';
  end if;
  if exists (
    select 1 from jsonb_array_elements_text(
      coalesce(p_profile -> 'domains', '[]'::jsonb) || coalesce(p_profile -> 'skills', '[]'::jsonb) || coalesce(p_profile -> 'stages', '[]'::jsonb)) x (v)
    where char_length(x.v) not between 1 and 60
  ) then
    raise exception 'invalid_profile';
  end if;

  -- Fields that go live at once (their column checks validate them again).
  update public.mentors m set
    city            = nullif(btrim(p_profile ->> 'city'), ''),
    state           = nullif(btrim(p_profile ->> 'state'), ''),
    linkedin        = nullif(btrim(p_profile ->> 'linkedin'), ''),
    designation     = nullif(btrim(p_profile ->> 'designation'), ''),
    experience      = nullif(btrim(p_profile ->> 'experience'), ''),
    bio             = nullif(btrim(p_profile ->> 'bio'), ''),
    domains         = v_domains,
    skills          = array(select jsonb_array_elements_text(coalesce(p_profile -> 'skills', '[]'::jsonb))),
    stages          = array(select jsonb_array_elements_text(coalesce(p_profile -> 'stages', '[]'::jsonb))),
    hours_per_month = nullif(p_profile ->> 'hours', '')::smallint,
    capacity        = coalesce(nullif(p_profile ->> 'startups', '')::smallint, m.capacity),
    available_days  = array(select jsonb_array_elements_text(coalesce(p_profile -> 'days', '[]'::jsonb))),
    available_from  = nullif(p_profile ->> 'from', '')::time,
    available_to    = nullif(p_profile ->> 'to', '')::time
  where m.id = v_mentor.id;

  -- Needs approval 1: organisation.
  v_new_org := btrim(coalesce(p_profile ->> 'organisation', ''));
  if char_length(v_new_org) not between 2 and 120 then
    raise exception 'invalid_organisation';
  end if;
  select r.payload into v_waiting from public.requests r
  where r.mentor_id = v_mentor.id and r.type = 'profile_change' and r.status = 'pending' and r.payload ->> 'key' = 'organisation'
  for update;
  if v_waiting is null or v_waiting ->> 'to' is distinct from v_new_org then
    update public.requests r set status = 'withdrawn'
    where r.mentor_id = v_mentor.id and r.type = 'profile_change' and r.status = 'pending' and r.payload ->> 'key' = 'organisation';
    if v_new_org is distinct from v_mentor.organisation then
      insert into public.requests (type, sender_id, sender_role, mentor_id, payload)
      values ('profile_change', v_uid, 'mentor', v_mentor.id,
              jsonb_build_object('key', 'organisation', 'from', v_mentor.organisation, 'to', v_new_org));
      v_asked := array_append(v_asked, 'organisation');
    end if;
  end if;

  -- Needs approval 2: engagement model with its note (Paid and Equity need one, Pro bono has none).
  v_new_model := coalesce(nullif(btrim(p_profile ->> 'model'), ''), v_mentor.engagement_model);
  if v_new_model not in ('pro-bono', 'paid', 'equity') then
    raise exception 'invalid_model';
  end if;
  v_new_note := case when v_new_model <> 'pro-bono' then nullif(btrim(p_profile ->> 'note'), '') end;
  if v_new_model <> 'pro-bono' and (v_new_note is null or char_length(v_new_note) > 300) then
    raise exception 'invalid_model_note';
  end if;
  v_waiting := null;
  select r.payload into v_waiting from public.requests r
  where r.mentor_id = v_mentor.id and r.type = 'profile_change' and r.status = 'pending' and r.payload ->> 'key' = 'model'
  for update;
  if v_waiting is null or v_waiting ->> 'to' is distinct from v_new_model or v_waiting ->> 'toNote' is distinct from v_new_note then
    update public.requests r set status = 'withdrawn'
    where r.mentor_id = v_mentor.id and r.type = 'profile_change' and r.status = 'pending' and r.payload ->> 'key' = 'model';
    if v_new_model is distinct from v_mentor.engagement_model or v_new_note is distinct from v_mentor.engagement_note then
      insert into public.requests (type, sender_id, sender_role, mentor_id, payload)
      values ('profile_change', v_uid, 'mentor', v_mentor.id,
              jsonb_build_object('key', 'model', 'from', v_mentor.engagement_model, 'to', v_new_model,
                                 'fromNote', v_mentor.engagement_note, 'toNote', v_new_note));
      v_asked := array_append(v_asked, 'model');
    end if;
  end if;

  perform public.write_audit('mentor.profile_saved', 'mentors', v_mentor.id::text,
                             jsonb_build_object('summary', v_name, 'sent_for_approval', to_jsonb(v_asked)));
  return v_asked;
end;
$$;


-- ---------------------------------------------------------------------------
-- 8. save_session_notes(session, html): as in requests_mentoring, but only an ACTIVE mentor may write,
--    the text without tags is 1 to 2,000 characters, and the startup hears about it only the first time.
-- ---------------------------------------------------------------------------
create or replace function public.save_session_notes(p_session_id uuid, p_html text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mentor_id uuid := public.my_mentor_id();
  v_session   public.sessions%rowtype;
  v_owner     uuid;
  v_first     boolean;
  v_text      text;
  v_now       timestamptz := now();
begin
  if v_mentor_id is null or public.session_mentor_id(p_session_id) is distinct from v_mentor_id then
    raise exception 'not_found';
  end if;
  if public.my_mentor_status() is distinct from 'active' then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into v_session from public.sessions s where s.id = p_session_id for update;
  if v_session.status = 'cancelled' or v_session.starts_at > v_now then
    raise exception 'not_editable';
  end if;

  -- Count what a person reads: no tags, and "&amp;" is one character.
  v_text := regexp_replace(coalesce(p_html, ''), '<[^>]*>', '', 'g');
  v_text := btrim(regexp_replace(v_text, '&(amp|lt|gt|nbsp);', 'x', 'g'));
  if char_length(v_text) not between 1 and 2000 then
    raise exception 'invalid_notes';
  end if;

  v_first := not exists (select 1 from public.session_notes n where n.session_id = p_session_id);
  insert into public.session_notes (session_id, mentor_id, notes_html, saved_at)
  values (p_session_id, v_mentor_id, p_html, v_now)
  on conflict (session_id) do update set notes_html = excluded.notes_html, saved_at = excluded.saved_at;

  if v_first then
    select st.owner_id into v_owner from public.startups st where st.id = public.session_startup_id(p_session_id);
    perform public.notify_user(v_owner, 'mentoring', 'edit_note', 'Session notes added',
                               'Your mentor added notes for "' || left(v_session.topic, 80) || '".', '/startup/sessions');
  end if;

  perform public.write_audit('session.notes_saved', 'sessions', p_session_id::text,
                             jsonb_build_object('summary', left(v_session.topic, 80)));
  return v_now;
end;
$$;


-- ---------------------------------------------------------------------------
-- 9. Triggers.
-- ---------------------------------------------------------------------------
-- 9a. After the association ended (or while a mentor is not active) everything is read-only (PRD 2.3).
--     The other mentor functions check this themselves; these two tables are written by functions that
--     do not. auth.uid() is empty for the server and for seed files: those are not limited.
create function public.require_active_mentor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and public.my_mentor_status() is distinct from 'active' then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.require_active_mentor() from public, anon, authenticated;

create trigger session_ratings_active_mentor
  before insert or update on public.session_ratings
  for each row when (new.rater_role = 'mentor')
  execute function public.require_active_mentor();

create trigger requests_session_change_active_mentor
  before insert on public.requests
  for each row when (new.type = 'reschedule_cancel' and new.sender_role = 'mentor')
  execute function public.require_active_mentor();

-- 9b. A bell note for AmpliNxt when a mentor asks for something. The links are Superadmin pages.
--     Requests are Super Admin only; mentor approvals are also for Reviewers (Superadmin PRD 4.2).
create function public.tell_team_about_mentor_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name    text := (select p.full_name from public.profiles p where p.id = new.sender_id);
  v_startup text := (select st.name from public.startups st where st.id = new.startup_id);
  v_all     public.app_role[] := array['super_admin', 'reviewer']::public.app_role[];
  v_super   public.app_role[] := array['super_admin']::public.app_role[];
begin
  if new.type = 'mentor_onboarding' then
    perform public.notify_team(v_all, 'mentors', 'how_to_reg', 'Mentor waiting for approval',
      v_name || ' sent the onboarding with the signed NDA and MoA.', '/mentors/review/' || new.id);
  elsif new.type = 'profile_change' then
    perform public.notify_team(v_all, 'mentors', 'manage_accounts', 'Mentor profile change to review',
      v_name || ' asked to change the ' || case new.payload ->> 'key' when 'organisation' then 'organisation' else 'engagement model' end || '.',
      '/mentors/review/' || new.id);
  elsif new.type = 'association' then
    perform public.notify_team(v_all, 'mentors', 'handshake', 'Mentor association request',
      v_name || ' asked to ' || (new.payload ->> 'kind') || ' the association.', '/mentors/association/' || new.id);
  elsif new.type = 'offer_to_mentor' then
    perform public.notify_team(v_super, 'requests', 'volunteer_activism', 'New offer to mentor',
      v_name || ' offered to mentor ' || coalesce(v_startup, 'a startup') || '.', '/requests/' || new.id);
  elsif new.type = 'reschedule_cancel' then
    perform public.notify_team(v_super, 'requests', 'edit_calendar',
      case new.payload ->> 'kind' when 'cancel' then 'Mentor asks to cancel a session' else 'Mentor asks for a new session time' end,
      v_name || ' gave the reason: ' || (new.payload ->> 'reason') || '.', '/requests/' || new.id);
  end if;
  return null;
end;
$$;

revoke all on function public.tell_team_about_mentor_request() from public, anon, authenticated;

create trigger requests_tell_team_mentor
  after insert on public.requests
  for each row when (new.sender_role = 'mentor' and new.status = 'pending')
  execute function public.tell_team_about_mentor_request();
