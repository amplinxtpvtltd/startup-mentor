-- =============================================================================
-- Mentor onboarding: step 4 "Engagement model" (30 Dec 2026)
--
-- Mentors choose Pro bono / Paid / Equity (with a short note) and their available days
-- while onboarding. Hours per month, "max startups at once" and the From/To times are no
-- longer asked anywhere. Their columns stay, so no data is lost and a rollback is easy.
--
-- Rollback: re-create the three functions from 20261228100200 and 20261229170000, and
-- set the capacity default back to 1.
-- =============================================================================

-- 1. Drafts: 'step4' is now a valid key.
create or replace function public.save_mentor_onboarding_draft(p_key text, p_data jsonb)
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
  if p_key is null or p_key not in ('step1', 'step2', 'step3', 'step4', 'step5', 'step7') then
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

-- 2. Submit: also checks and copies step 4.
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
  v_model   text;
  v_note    text;
  v_days    text[];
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

  -- Step 4: engagement model, its note (Paid and Equity only) and the available days.
  v_model := coalesce(v_d #>> '{step4,model}', '');
  if v_model not in ('pro-bono', 'paid', 'equity') then
    raise exception 'engagement_missing';
  end if;
  v_note := case when v_model = 'pro-bono' then null else nullif(btrim(v_d #>> '{step4,note}'), '') end;
  if v_model <> 'pro-bono' and (v_note is null or char_length(v_note) > 300) then
    raise exception 'note_missing';
  end if;
  -- Only real week days are kept, each once, Monday first.
  select coalesce(array_agg(w.day order by w.pos), '{}') into v_days
  from unnest(array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']) with ordinality w (day, pos)
  where coalesce(v_d #> '{step4,days}', '[]'::jsonb) ? w.day;
  if cardinality(v_days) < 1 then
    raise exception 'days_missing';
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
    engagement_model = v_model,
    engagement_note  = v_note,
    available_days   = v_days,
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

-- 3. Profile save: no longer overwrites the removed fields.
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
    available_days  = array(select jsonb_array_elements_text(coalesce(p_profile -> 'days', '[]'::jsonb)))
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
-- 4. Capacity is no longer typed by the mentor, so every mentor gets the standard 4.
--    Existing rows are raised only when the mentor never filled in Engagement
--    (no hours saved), so a number someone chose is kept.
-- ---------------------------------------------------------------------------
alter table public.mentors alter column capacity set default 4;
update public.mentors set capacity = 4 where capacity = 1 and hours_per_month is null;
