-- ============================================================================
-- 20261229130000_admin_applications.sql
--
-- Superadmin panel, Applications area (SA-13, Superadmin PRD §6.3): review of applications,
-- selection rounds, final decision, key profile edits and onboarding documents.
-- Used by production/superadmin/src/lib/applications/*.ts.
--
-- Who: Super Admin and Reviewer (`require_reviewer()` is the first line of every function;
-- same rule as `applications` = edit in src/lib/auth/rbac.ts). The Viewer has no access.
--
-- Pattern (same as admin_core):
--   * One transaction per decision: lock, check the state again, save, notify the startup, audit.
--   * Outcomes the screen explains are returned as {"result": "<word>"}. "ok" also carries who to
--     email ({"email", "name", "startup"}); the app sends the email after the transaction.
--   * Opening a file is written to the audit log (privacy).
--   * Lock order is always startups -> applications -> the rest, as in save_startup_profile,
--     so two people working at once wait for each other and never block each other for good.
--
-- The trigger applications_after_status (registration migration) moves startups.access_state and
-- writes the startup's timeline whenever applications.status changes.
--
-- Depends on: all earlier migrations (admin_access for require_reviewer / notify_user).
-- Rollback: drop the functions below and put the seven *_select_admin policies of section 9 back
-- to `(select public.is_admin())`. No table or column is changed.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. Small helpers. Only the functions of this file use them (not callable from a browser).
-- ---------------------------------------------------------------------------

-- "Tue, 5 Jan 2027, 3:00 PM IST" for messages.
create function public.applications_ist_text(p_at timestamptz)
returns text language sql stable set search_path = ''
as $$ select to_char(p_at at time zone 'Asia/Kolkata', 'FMDy, FMDD Mon YYYY, FMHH12:MI AM') || ' IST' $$;

-- Words for the five registration documents (same as DOC_RULES in the startup app).
create function public.applications_doc_name(p_type text)
returns text language sql immutable set search_path = ''
as $$
  select case p_type when 'pitch' then 'Pitch deck' when 'coi' then 'Certificate of Incorporation'
                     when 'pan' then 'Company PAN' when 'gst' then 'GST certificate' when 'dpiit' then 'DPIIT recognition' end
$$;

-- First founder's name, for "Startup (Founder)" in the lists.
create function public.applications_founder_name(p_startup_id uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select t.name from public.startup_team t
  where t.startup_id = p_startup_id and t.kind = 'founder' order by t.position limit 1
$$;

-- Locks one application (its startup first, see "Lock order" above) and returns it. Empty row = not found.
create function public.applications_lock(p_id uuid)
returns public.applications
language plpgsql security definer set search_path = ''
as $$
declare
  v public.applications;
begin
  perform 1 from public.startups s
  where s.id = (select a.startup_id from public.applications a where a.id = p_id) for update;
  select * into v from public.applications a where a.id = p_id for update;
  return v;
end;
$$;

-- Bell notification for the startup's account holder. Returns the "ok" answer with who to email.
create function public.applications_tell_startup(p_startup_id uuid, p_category text, p_icon text, p_title text, p_body text, p_href text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v record;
begin
  select p.id, p.email, p.full_name, s.name into v
  from public.startups s join public.profiles p on p.id = s.owner_id where s.id = p_startup_id;
  perform public.notify_user(v.id, p_category, p_icon, p_title, p_body, p_href);
  return jsonb_build_object('result', 'ok', 'email', v.email, 'name', v.full_name, 'startup', v.name);
end;
$$;

-- Rewrites the note the startup sees while documents are requested: which files, then the reviewer's
-- comment. Called after a request and after each file that arrives, so the list is never out of date.
create function public.applications_refresh_documents_note(p_application_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_note text;
begin
  select 'Please upload: ' || string_agg(public.applications_doc_name(d.doc_type), ', ' order by d.doc_type) || '.'
         || coalesce(' ' || (array_agg(d.requested_note order by d.updated_at desc) filter (where d.requested_note is not null))[1], '')
    into v_note
  from public.applications a join public.startup_documents d on d.startup_id = a.startup_id and d.status = 'requested'
  where a.id = p_application_id;
  update public.applications a set documents_note = left(v_note, 500) where a.id = p_application_id;
  return v_note;
end;
$$;


-- ---------------------------------------------------------------------------
-- 2. Applications tab: counts, filter choices, list.
-- ---------------------------------------------------------------------------
create function public.admin_application_tab_counts()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_reviewer();
  return jsonb_build_object(
    'new_applications', (select count(*) from public.applications a where a.status = 'submitted'),
    'pending_profile_edits', (select count(*) from public.requests r
                              where r.type = 'profile_change' and r.startup_id is not null and r.status = 'pending'),
    -- Ready to verify = both signed copies were sent.
    'pending_verification', (select count(*) from public.applications a where a.status = 'selected' and 2 = (
                               select count(*) from public.onboarding_documents d
                               where d.startup_id = a.startup_id and d.status = 'pending')));
end;
$$;

-- Cohorts (default first, disabled ones too: their applications go on) and the domains in use.
create function public.admin_application_filter_options()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_reviewer();
  return jsonb_build_object(
    'cohorts', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'is_default', c.is_default)
                                          order by c.is_default desc, c.start_date desc, c.name) from public.cohorts c), '[]'::jsonb),
    'domains', coalesce((select jsonb_agg(x.domain order by x.domain)
                         from (select distinct unnest(s.domains) as domain
                               from public.startups s join public.applications a on a.startup_id = s.id) x), '[]'::jsonb));
end;
$$;

-- One page of applications, newest first. Every filter is optional (NULL = all).
-- The search compares plain text (strpos), so "%" and "_" typed by a person mean themselves.
create function public.admin_list_applications(p_cohort uuid, p_status text, p_domain text, p_q text, p_page integer, p_size integer)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_size integer := least(greatest(p_size, 1), 100);
begin
  perform public.require_reviewer();
  return (
    with hits as materialized (
      select a.id, a.status, a.submitted_at, s.id as startup_id, s.name, s.domains, c.name as cohort
      from public.applications a
      join public.startups s on s.id = a.startup_id
      join public.cohorts c on c.id = a.cohort_id
      where (p_cohort is null or a.cohort_id = p_cohort)
        and (p_status is null or a.status = p_status)
        and (p_domain is null or p_domain = any (s.domains))
        and (p_q is null or strpos(lower(s.name), lower(p_q)) > 0)
    )
    select jsonb_build_object('total', (select count(*) from hits), 'rows', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'startup', x.name, 'founder', public.applications_founder_name(x.startup_id),
                                          'domains', x.domains, 'cohort', x.cohort, 'submitted_at', x.submitted_at, 'status', x.status)
                       order by x.submitted_at desc, x.id)
      from (select * from hits h order by h.submitted_at desc, h.id limit v_size offset (greatest(p_page, 1) - 1) * v_size) x), '[]'::jsonb))
  );
end;
$$;


-- ---------------------------------------------------------------------------
-- 3. Application detail. Opening a Submitted application starts the review (Submitted = "not opened
--    yet"), so the startup's timeline moves to "Under review". NULL = no such application.
-- ---------------------------------------------------------------------------
create function public.admin_open_application(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v public.applications;
begin
  perform public.require_reviewer();
  if exists (select 1 from public.applications a where a.id = p_id and a.status = 'submitted') then
    v := public.applications_lock(p_id);
    if v.status = 'submitted' then   -- still true now that the row is locked
      update public.applications a set status = 'under_review' where a.id = p_id;
      perform public.write_audit('application.review_started', 'applications', p_id::text,
        jsonb_build_object('summary', (select s.name from public.startups s where s.id = v.startup_id)));
    end if;
  end if;

  return (
    select jsonb_build_object(
      'id', a.id, 'status', a.status, 'cohort', c.name, 'submitted_at', a.submitted_at,
      'reject_reason', a.reject_reason, 'decision_reason', a.decision_reason, 'reapply_at', a.reapply_at,
      'startup', s.name, 'category', s.category, 'domains', s.domains, 'founded_year', s.founded_year,
      'hq_city', s.hq_city, 'hq_state', s.hq_state, 'website', s.website, 'team_size', s.team_size,
      'stage', s.stage, 'funding', s.funding, 'problem', s.problem, 'solution', s.solution, 'customer', s.customer,
      'business_model', s.business_model, 'traction', s.traction, 'competitors', s.competitors, 'valuation_inr', s.valuation_inr::text,
      'founders', coalesce((select jsonb_agg(jsonb_build_object('name', t.name, 'role', t.role, 'email', t.email, 'phone', t.phone) order by t.position)
                            from public.startup_team t where t.startup_id = s.id and t.kind = 'founder'), '[]'::jsonb),
      'primary_contact', coalesce((select t.name from public.startup_team t
                                   where t.startup_id = s.id and t.kind = 'founder' and t.position = coalesce(s.contact_founder_pos, 0)),
                                  public.applications_founder_name(s.id)),
      -- All five documents, also the ones never uploaded. `edit_id` = a new file waiting in Profile edits.
      'documents', (select jsonb_agg(jsonb_build_object('type', k.type, 'file_name', d.file_name, 'status', d.status,
                             'edit_id', (select r.id from public.requests r where r.startup_id = s.id and r.type = 'profile_change'
                                           and r.status = 'pending' and r.payload ->> 'key' = 'doc:' || k.type limit 1)) order by k.pos)
                    from (values ('pitch', 1), ('coi', 2), ('pan', 3), ('gst', 4), ('dpiit', 5)) k(type, pos)
                    left join public.startup_documents d on d.startup_id = s.id and d.doc_type = k.type))
    from public.applications a
    join public.startups s on s.id = a.startup_id
    join public.cohorts c on c.id = a.cohort_id
    where a.id = p_id
  );
end;
$$;

-- Shortlist: opens Selection rounds. Only while the application is in review.
create function public.admin_shortlist_application(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v public.applications;
  v_answer jsonb;
begin
  perform public.require_reviewer();
  v := public.applications_lock(p_id);
  if v.id is null then return jsonb_build_object('result', 'not_found'); end if;
  if v.status not in ('submitted', 'under_review', 'documents_requested') then return jsonb_build_object('result', 'wrong_status'); end if;

  update public.applications a set status = 'shortlisted', documents_note = null where a.id = p_id;
  -- The decision is made: files that were asked for are no longer wanted.
  update public.startup_documents d set status = 'missing', requested_note = null where d.startup_id = v.startup_id and d.status = 'requested';
  v_answer := public.applications_tell_startup(v.startup_id, 'application', 'star', 'You are shortlisted',
    'Your application moved to the selection rounds. AmpliNxt will share the date of the Primary round.', '/startup/application#rounds');
  perform public.write_audit('application.shortlisted', 'applications', p_id::text, jsonb_build_object('summary', v_answer ->> 'startup'));
  return v_answer;
end;
$$;

-- Asks for files that were never uploaded. The startup uploads them on its profile (they arrive in
-- Profile edits); when the last one is approved the application goes back to "Under review".
create function public.admin_request_documents(p_id uuid, p_docs text[], p_note text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v public.applications;
  v_note text := nullif(btrim(p_note), '');
  v_text text;
  v_answer jsonb;
begin
  perform public.require_reviewer();
  if p_docs is null or cardinality(p_docs) not between 1 and 5 or not p_docs <@ array['pitch', 'coi', 'pan', 'gst', 'dpiit']
     or char_length(v_note) > 300 then
    raise exception 'invalid_input';
  end if;
  v := public.applications_lock(p_id);
  if v.id is null then return jsonb_build_object('result', 'not_found'); end if;
  if v.status not in ('submitted', 'under_review', 'documents_requested') then return jsonb_build_object('result', 'wrong_status'); end if;
  if exists (select 1 from public.startup_documents d
             where d.startup_id = v.startup_id and d.doc_type = any (p_docs) and d.storage_path is not null) then
    return jsonb_build_object('result', 'already_uploaded');
  end if;

  insert into public.startup_documents (startup_id, doc_type, status, requested_note)
  select v.startup_id, x.type, 'requested', v_note from (select distinct unnest(p_docs) as type) x
  on conflict (startup_id, doc_type) do update set status = 'requested', requested_note = excluded.requested_note;
  v_text := public.applications_refresh_documents_note(p_id);
  update public.applications a set status = 'documents_requested' where a.id = p_id;

  v_answer := public.applications_tell_startup(v.startup_id, 'application', 'upload_file', 'AmpliNxt needs more documents', v_text, '/startup/profile/edit');
  perform public.write_audit('application.documents_requested', 'applications', p_id::text,
    jsonb_build_object('summary', (v_answer ->> 'startup') || ': '
      || (select string_agg(public.applications_doc_name(x.type), ', ') from (select distinct unnest(p_docs) as type) x), 'reason', v_note));
  return v_answer || jsonb_build_object('text', v_text);
end;
$$;

-- Reject: possible until the final decision (also for a shortlisted startup that did not qualify).
create function public.admin_reject_application(p_id uuid, p_reason text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v public.applications;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_answer jsonb;
begin
  perform public.require_reviewer();
  if char_length(v_reason) not between 5 and 300 then raise exception 'reason_required'; end if;
  v := public.applications_lock(p_id);
  if v.id is null then return jsonb_build_object('result', 'not_found'); end if;
  if v.status not in ('submitted', 'under_review', 'documents_requested', 'shortlisted') then return jsonb_build_object('result', 'wrong_status'); end if;

  update public.applications a set status = 'rejected', reject_reason = v_reason, documents_note = null, decided_by = (select auth.uid()) where a.id = p_id;
  update public.startup_documents d set status = 'missing', requested_note = null where d.startup_id = v.startup_id and d.status = 'requested';
  -- A round that was still booked does not take place: the startup must not see a date or a Join button.
  update public.selection_rounds r set status = 'not_scheduled', starts_at = null, meeting_link = null, attendance_confirmed_at = null
  where r.application_id = p_id and r.status = 'scheduled';

  v_answer := public.applications_tell_startup(v.startup_id, 'application', 'cancel', 'Your application was not selected',
    'Reason: ' || v_reason, '/startup/application#decision');
  perform public.write_audit('application.rejected', 'applications', p_id::text, jsonb_build_object('summary', v_answer ->> 'startup', 'reason', v_reason));
  return v_answer;
end;
$$;

-- "Mark verified" tick on one uploaded document (on or off).
create function public.admin_verify_startup_document(p_id uuid, p_doc text, p_verified boolean)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v public.applications;
begin
  perform public.require_reviewer();
  if p_verified is null then raise exception 'invalid_input'; end if;
  v := public.applications_lock(p_id);
  update public.startup_documents d
  set status = case when p_verified then 'verified' else 'pending' end,
      verified_by = case when p_verified then (select auth.uid()) end,
      verified_at = case when p_verified then now() end
  where d.startup_id = v.startup_id and d.doc_type = p_doc and d.storage_path is not null and d.scan_status <> 'infected';
  if not found then return 'not_found'; end if;
  perform public.write_audit(case when p_verified then 'application.document_verified' else 'application.document_unverified' end,
    'applications', p_id::text, jsonb_build_object('summary',
      (select s.name from public.startups s where s.id = v.startup_id) || ': ' || public.applications_doc_name(p_doc)));
  return 'ok';
end;
$$;

-- Where one application document is stored, after writing who opened it. NULL = no file, or an infected one.
create function public.admin_open_startup_document(p_id uuid, p_doc text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v record;
begin
  perform public.require_reviewer();
  select d.storage_path, d.file_name, s.name into v
  from public.applications a join public.startups s on s.id = a.startup_id
  join public.startup_documents d on d.startup_id = s.id and d.doc_type = p_doc
  where a.id = p_id and d.storage_path is not null and d.scan_status <> 'infected';
  if v.storage_path is null then return null; end if;
  perform public.write_audit('application.document_opened', 'applications', p_id::text,
    jsonb_build_object('summary', v.name || ': ' || public.applications_doc_name(p_doc)));
  return jsonb_build_object('path', v.storage_path, 'name', v.file_name);
end;
$$;


-- ---------------------------------------------------------------------------
-- 4. Selection rounds.
-- ---------------------------------------------------------------------------
-- Shortlisted and selected startups of one cohort, the ones needing a step first.
create function public.admin_list_rounds(p_cohort uuid, p_q text, p_page integer, p_size integer)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_size integer := least(greatest(p_size, 1), 100);
begin
  perform public.require_reviewer();
  return (
    with hits as materialized (
      select a.id, s.id as startup_id, s.name, to_jsonb(p) as prim, to_jsonb(q) as sec,
             coalesce(q.starts_at, p.starts_at) as next_at,
             case when p.id is null then 0                                 -- nothing booked
                  when p.status = 'scheduled' then 1                       -- primary booked
                  when p.result = 'not_qualified' then 5
                  when q.id is null then 2                                 -- secondary to schedule
                  when q.status = 'scheduled' then 3                       -- secondary booked
                  when q.result = 'not_qualified' then 5
                  else 4 end as step                                       -- both qualified
      from public.applications a
      join public.startups s on s.id = a.startup_id
      left join public.selection_rounds p on p.application_id = a.id and p.round = 'primary' and p.status <> 'not_scheduled'
      left join public.selection_rounds q on q.application_id = a.id and q.round = 'secondary' and q.status <> 'not_scheduled'
      where a.status in ('shortlisted', 'selected')
        and (p_cohort is null or a.cohort_id = p_cohort)
        and (p_q is null or strpos(lower(s.name), lower(p_q)) > 0)
    )
    select jsonb_build_object('total', (select count(*) from hits), 'rows', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'startup', x.name, 'founder', public.applications_founder_name(x.startup_id),
                                          'primary', x.prim, 'secondary', x.sec) order by x.step, x.next_at nulls first, x.name, x.id)
      from (select * from hits h order by h.step, h.next_at nulls first, h.name, h.id limit v_size offset (greatest(p_page, 1) - 1) * v_size) x), '[]'::jsonb))
  );
end;
$$;

-- Books a round, or changes a booked one (new date, or the meeting link added later).
-- A new date needs a new "I will attend". The link itself is never put in the message: the startup
-- sees it from 15 minutes before the start (view my_selection_rounds).
create function public.admin_schedule_round(p_id uuid, p_round text, p_starts_at timestamptz, p_minutes integer, p_link text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v public.applications;
  v_old public.selection_rounds;
  v_link text := nullif(btrim(p_link), '');
  v_label text := initcap(p_round) || ' round';
  v_moved boolean;
  v_text text;
  v_answer jsonb;
begin
  perform public.require_reviewer();
  if p_round is null or p_round not in ('primary', 'secondary') or p_minutes is null or p_minutes not in (30, 45, 60) or p_starts_at is null
     or (v_link is not null and (v_link !~ '^https://' or char_length(v_link) > 500)) then
    raise exception 'invalid_input';
  end if;
  v := public.applications_lock(p_id);
  if v.id is null then return jsonb_build_object('result', 'not_found'); end if;
  if v.status <> 'shortlisted' then return jsonb_build_object('result', 'wrong_status'); end if;
  if p_starts_at <= now() then return jsonb_build_object('result', 'in_past'); end if;
  if p_round = 'secondary' and not exists (select 1 from public.selection_rounds r
      where r.application_id = p_id and r.round = 'primary' and r.result = 'qualified') then
    return jsonb_build_object('result', 'primary_first');
  end if;
  select * into v_old from public.selection_rounds r where r.application_id = p_id and r.round = p_round for update;
  if v_old.status = 'attended' then return jsonb_build_object('result', 'already_held'); end if;

  v_moved := v_old.starts_at is distinct from p_starts_at;
  insert into public.selection_rounds (application_id, round, status, starts_at, duration_minutes, meeting_link, scheduled_by)
  values (p_id, p_round, 'scheduled', p_starts_at, p_minutes, v_link, (select auth.uid()))
  on conflict (application_id, round) do update
    set status = 'scheduled', starts_at = excluded.starts_at, duration_minutes = excluded.duration_minutes,
        meeting_link = excluded.meeting_link, scheduled_by = excluded.scheduled_by,
        attendance_confirmed_at = case when v_moved then null else selection_rounds.attendance_confirmed_at end;

  v_text := public.applications_ist_text(p_starts_at) || ' · ' || p_minutes || ' minutes, online.'
            || case when v_moved then ' Please confirm that you will attend.' else '' end;
  v_answer := public.applications_tell_startup(v.startup_id, 'application', 'event',
    v_label || case when v_old.status is distinct from 'scheduled' then ' scheduled' when v_moved then ' moved to a new time' else ' details updated' end,
    v_text, '/startup/application#rounds');
  perform public.write_audit(case when v_old.status = 'scheduled' then 'round.changed' else 'round.scheduled' end, 'selection_rounds', p_id::text,
    jsonb_build_object('summary', (v_answer ->> 'startup') || ': ' || v_label || ', ' || public.applications_ist_text(p_starts_at)
      || case when v_link is distinct from v_old.meeting_link and v_old.status = 'scheduled' then ', meeting link changed' else '' end));
  return v_answer || jsonb_build_object('text', v_text, 'moved', v_moved);
end;
$$;

-- Result of a booked round. Not qualified: the application stays open until someone rejects it
-- (with a reason the startup sees) on the Application page.
create function public.admin_record_round_result(p_id uuid, p_round text, p_result text, p_note text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v public.applications;
  v_note text := nullif(btrim(p_note), '');
  v_label text := initcap(p_round) || ' round';
  v_text text;
  v_answer jsonb;
begin
  perform public.require_reviewer();
  if p_round is null or p_round not in ('primary', 'secondary') or p_result is null or p_result not in ('qualified', 'not_qualified')
     or char_length(v_note) > 300 then
    raise exception 'invalid_input';
  end if;
  v := public.applications_lock(p_id);
  if v.id is null then return jsonb_build_object('result', 'not_found'); end if;
  if v.status <> 'shortlisted' then return jsonb_build_object('result', 'wrong_status'); end if;
  update public.selection_rounds r set status = 'attended', result = p_result, result_note = v_note
  where r.application_id = p_id and r.round = p_round and r.status = 'scheduled';
  if not found then return jsonb_build_object('result', 'not_scheduled'); end if;

  v_text := case when p_result = 'not_qualified' then 'Not qualified in the ' || v_label || '.'
                 when p_round = 'primary' then 'Qualified for the Secondary round.'
                 else 'Qualified for the final decision.' end || coalesce(' ' || v_note, '');
  v_answer := public.applications_tell_startup(v.startup_id, 'application', 'task_alt', v_label || ' result published', v_text, '/startup/application#rounds');
  perform public.write_audit('round.result_recorded', 'selection_rounds', p_id::text,
    jsonb_build_object('summary', (v_answer ->> 'startup') || ': ' || v_label || ', ' || replace(p_result, '_', ' '), 'reason', v_note));
  return v_answer || jsonb_build_object('text', v_text);
end;
$$;


-- ---------------------------------------------------------------------------
-- 5. Final decision.
-- ---------------------------------------------------------------------------
-- Startups that qualified in both rounds, or that already have a decision. Undecided first.
create function public.admin_list_final_decisions(p_cohort uuid, p_decision text, p_q text, p_page integer, p_size integer)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_size integer := least(greatest(p_size, 1), 100);
begin
  perform public.require_reviewer();
  return (
    with hits as materialized (
      select a.id, s.id as startup_id, s.name, c.name as cohort, a.decision, a.decided_at
      from public.applications a
      join public.startups s on s.id = a.startup_id
      join public.cohorts c on c.id = a.cohort_id
      where (a.decision is not null or (a.status = 'shortlisted' and 2 = (
              select count(*) from public.selection_rounds r where r.application_id = a.id and r.result = 'qualified')))
        and (p_cohort is null or a.cohort_id = p_cohort)
        and (p_decision is null or coalesce(a.decision, 'pending') = p_decision)
        and (p_q is null or strpos(lower(s.name), lower(p_q)) > 0)
    )
    select jsonb_build_object('total', (select count(*) from hits), 'rows', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'startup', x.name, 'founder', public.applications_founder_name(x.startup_id),
                                          'cohort', x.cohort, 'decision', x.decision, 'decided_at', x.decided_at)
                       order by x.decided_at desc nulls first, x.name, x.id)
      from (select * from hits h order by h.decided_at desc nulls first, h.name, h.id limit v_size offset (greatest(p_page, 1) - 1) * v_size) x), '[]'::jsonb))
  );
end;
$$;

-- Selected / Waitlisted / Not selected. Both rounds must be qualified. A decision is final, except
-- Waitlisted: when a place opens up (or not) it can become Selected or Not selected.
-- Selected opens Onboarding for the startup (through the status trigger).
create function public.admin_decide_application(p_id uuid, p_decision text, p_note text, p_reapply_on date)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v public.applications;
  v_note text := nullif(btrim(p_note), '');
  v_reapply date := case when p_decision = 'not_selected' then p_reapply_on end;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_text text;
  v_answer jsonb;
begin
  perform public.require_reviewer();
  if p_decision is null or p_decision not in ('selected', 'waitlisted', 'not_selected') or char_length(v_note) not between 5 and 300 then
    raise exception 'invalid_input';
  end if;
  if p_decision = 'not_selected' and (v_note is null or v_reapply is null or v_reapply <= v_today or v_reapply > v_today + 1100) then
    raise exception 'reason_and_date_required';
  end if;
  v := public.applications_lock(p_id);
  if v.id is null then return jsonb_build_object('result', 'not_found'); end if;
  if v.status not in ('shortlisted', 'waitlisted') or v.decision = p_decision then return jsonb_build_object('result', 'already_decided'); end if;
  if v.status = 'shortlisted' and 2 <> (select count(*) from public.selection_rounds r where r.application_id = p_id and r.result = 'qualified') then
    return jsonb_build_object('result', 'rounds_open');
  end if;

  update public.applications a
  set status = p_decision, decision = p_decision, decision_reason = v_note, reapply_at = v_reapply,
      decided_by = (select auth.uid()), decided_at = now()
  where a.id = p_id;

  v_text := case p_decision
    when 'selected' then 'Sign and upload two documents in Onboarding to open Boot Camp, Mentors and Investor Connect.'
    when 'waitlisted' then 'AmpliNxt will tell you here and by email if a place opens up.'
    else 'You can apply again from ' || to_char(v_reapply, 'FMDD Mon YYYY') || '.' end
    || coalesce(case when p_decision = 'not_selected' then ' Reason: ' else ' Note from AmpliNxt: ' end || v_note, '');
  v_answer := public.applications_tell_startup(v.startup_id, 'application',
    case p_decision when 'selected' then 'verified' when 'waitlisted' then 'hourglass_top' else 'cancel' end,
    case p_decision when 'selected' then 'Congratulations, you are selected' when 'waitlisted' then 'You are on the waitlist'
                    else 'Your application was not selected' end,
    v_text, case when p_decision = 'selected' then '/startup/onboarding' else '/startup/application#decision' end);
  perform public.write_audit('application.' || p_decision, 'applications', p_id::text,
    jsonb_build_object('summary', (v_answer ->> 'startup') || case when v.decision is not null then ' (was waitlisted)' else '' end
      || case when v_reapply is not null then ', can apply again from ' || to_char(v_reapply, 'FMDD Mon YYYY') else '' end, 'reason', v_note));
  return v_answer || jsonb_build_object('text', v_text);
end;
$$;


-- ---------------------------------------------------------------------------
-- 6. Onboarding. The record id is the application id: one per selected startup.
-- ---------------------------------------------------------------------------
-- p_id = one record (detail page), NULL = the list. Ready-to-verify first, onboarded last.
create function public.admin_list_onboarding(p_id uuid, p_q text, p_page integer, p_size integer)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_size integer := least(greatest(p_size, 1), 100);
begin
  perform public.require_reviewer();
  return (
    with hits as materialized (
      select a.id, a.status, a.decided_at, s.id as startup_id, s.name, c.name as cohort,
             (select count(*) from public.onboarding_documents d where d.startup_id = s.id and d.status = 'pending') as waiting,
             exists (select 1 from public.onboarding_documents d where d.startup_id = s.id and d.status = 'rejected') as rejected
      from public.applications a
      join public.startups s on s.id = a.startup_id
      join public.cohorts c on c.id = a.cohort_id
      where a.status in ('selected', 'onboarded')
        and (p_id is null or a.id = p_id)
        and (p_q is null or strpos(lower(s.name), lower(p_q)) > 0)
    )
    select jsonb_build_object('total', (select count(*) from hits), 'rows', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'startup', x.name, 'founder', public.applications_founder_name(x.startup_id), 'cohort', x.cohort,
               'status', case when x.status = 'onboarded' then 'verified' when x.rejected then 'rejected' else 'pending' end,
               -- "uploaded" = the startup is still preparing it and has not sent it: not shown as received.
               'docs', coalesce((select jsonb_object_agg(d.kind, jsonb_build_object('file_name', d.file_name, 'uploaded_at', d.uploaded_at,
                                                         'status', d.status, 'reason', d.reject_reason))
                                 from public.onboarding_documents d where d.startup_id = x.startup_id and d.status <> 'uploaded'), '{}'::jsonb))
             order by x.status = 'onboarded', x.waiting desc, x.decided_at desc nulls last, x.name, x.id)
      from (select * from hits h order by h.status = 'onboarded', h.waiting desc, h.decided_at desc nulls last, h.name, h.id
            limit v_size offset (greatest(p_page, 1) - 1) * v_size) x), '[]'::jsonb))
  );
end;
$$;

-- "Verify and mark Onboarded": both signed copies must be waiting for a check.
create function public.admin_verify_onboarding(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v public.applications;
  v_answer jsonb;
begin
  perform public.require_reviewer();
  v := public.applications_lock(p_id);
  if v.id is null then return jsonb_build_object('result', 'not_found'); end if;
  if v.status <> 'selected' then return jsonb_build_object('result', 'wrong_status'); end if;
  perform 1 from public.onboarding_documents d where d.startup_id = v.startup_id for update;
  if 2 <> (select count(*) from public.onboarding_documents d
           where d.startup_id = v.startup_id and d.status = 'pending' and d.scan_status <> 'infected') then
    return jsonb_build_object('result', 'documents_not_ready');
  end if;

  update public.onboarding_documents d set status = 'verified', verified_by = (select auth.uid()), verified_at = now(), reject_reason = null
  where d.startup_id = v.startup_id;
  update public.applications a set status = 'onboarded' where a.id = p_id;
  v_answer := public.applications_tell_startup(v.startup_id, 'program', 'celebration', 'You are onboarded',
    'AmpliNxt verified your documents. Boot Camp, Mentors and Investor Connect are open.', '/startup/onboarding');
  perform public.write_audit('onboarding.verified', 'applications', p_id::text, jsonb_build_object('summary', (v_answer ->> 'startup') || ' is onboarded'));
  return v_answer;
end;
$$;

-- Reject one or both signed copies. The rejected file is cleared so the startup uploads a new one.
-- The other copy goes back to "uploaded" (file kept): the startup then sends both again with one
-- button, which is what submit_onboarding_documents() expects.
create function public.admin_reject_onboarding_documents(p_id uuid, p_kinds text[], p_reason text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v public.applications;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_names text;
  v_files jsonb;
  v_answer jsonb;
begin
  perform public.require_reviewer();
  if p_kinds is null or cardinality(p_kinds) not between 1 and 2 or not p_kinds <@ array['agreement', 'terms'] then raise exception 'invalid_input'; end if;
  if char_length(v_reason) not between 5 and 300 then raise exception 'reason_required'; end if;
  v := public.applications_lock(p_id);
  if v.id is null then return jsonb_build_object('result', 'not_found'); end if;
  if v.status <> 'selected' then return jsonb_build_object('result', 'wrong_status'); end if;
  perform 1 from public.onboarding_documents d where d.startup_id = v.startup_id for update;
  if 2 <> (select count(*) from public.onboarding_documents d where d.startup_id = v.startup_id and d.status = 'pending') then
    return jsonb_build_object('result', 'documents_not_ready');
  end if;

  select string_agg(case d.kind when 'agreement' then 'Program Agreement' else 'Terms & Conditions' end, ' and ' order by d.kind), jsonb_agg(d.storage_path)
    into v_names, v_files
  from public.onboarding_documents d where d.startup_id = v.startup_id and d.kind = any (p_kinds);
  update public.onboarding_documents d
  set status = 'rejected', reject_reason = v_reason, storage_path = null, file_name = null, size_bytes = null, submitted_at = null
  where d.startup_id = v.startup_id and d.kind = any (p_kinds);
  update public.onboarding_documents d set status = 'uploaded', submitted_at = null
  where d.startup_id = v.startup_id and d.status = 'pending';

  v_answer := public.applications_tell_startup(v.startup_id, 'program', 'error', 'Please upload again: ' || v_names, 'Reason: ' || v_reason, '/startup/onboarding');
  -- The path of the cleared file is kept here, so the file clean-up job (or a person) can find it.
  perform public.write_audit('onboarding.rejected', 'applications', p_id::text,
    jsonb_build_object('summary', (v_answer ->> 'startup') || ': ' || v_names, 'reason', v_reason, 'cleared_files', v_files));
  return v_answer || jsonb_build_object('text', v_names);
end;
$$;

-- Where one signed copy is stored, after writing who opened it. NULL = no file, or an infected one.
create function public.admin_open_onboarding_document(p_id uuid, p_kind text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v record;
begin
  perform public.require_reviewer();
  select d.storage_path, d.file_name, s.name into v
  from public.applications a join public.startups s on s.id = a.startup_id
  join public.onboarding_documents d on d.startup_id = s.id and d.kind = p_kind
  where a.id = p_id and a.status in ('selected', 'onboarded') and d.status <> 'uploaded'
    and d.storage_path is not null and d.scan_status <> 'infected';
  if v.storage_path is null then return null; end if;
  perform public.write_audit('onboarding.document_opened', 'applications', p_id::text,
    jsonb_build_object('summary', v.name || ': ' || case p_kind when 'agreement' then 'Program Agreement' else 'Terms & Conditions' end));
  return jsonb_build_object('path', v.storage_path, 'name', v.file_name);
end;
$$;

-- A new version of a blank template. The file must already be in the bucket (uploaded by the caller,
-- Storage policy onboarding_docs_insert_templates_admin). Startups always get the newest version.
create function public.admin_add_onboarding_template(p_kind text, p_path text, p_file_name text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_version integer;
begin
  perform public.require_reviewer();
  if not exists (select 1 from storage.objects o where o.bucket_id = 'onboarding-docs' and o.name = p_path and p_path like 'templates/%') then
    raise exception 'file_missing';
  end if;
  perform pg_advisory_xact_lock(hashtext('aeco.onboarding_template'));   -- two uploads at once get two numbers
  select coalesce(max(t.version), 0) + 1 into v_version from public.onboarding_templates t where t.kind = p_kind;
  insert into public.onboarding_templates (kind, version, storage_path, file_name, created_by)
  values (p_kind, v_version, p_path, p_file_name, (select auth.uid()));
  perform public.write_audit('onboarding.template_added', 'onboarding_templates', p_kind || '-v' || v_version,
    jsonb_build_object('summary', case p_kind when 'agreement' then 'Program Agreement' else 'Terms & Conditions' end || ', version ' || v_version));
  return v_version;
end;
$$;


-- ---------------------------------------------------------------------------
-- 7. Profile edits: `requests` of type profile_change from startups (written by save_startup_profile).
--    One request = one field: payload {key, field, from, to, value}.
-- ---------------------------------------------------------------------------
-- p_id = one request (detail page), NULL = the list. Pending first, then newest. Withdrawn ones are left out.
create function public.admin_list_profile_edits(p_id uuid, p_q text, p_page integer, p_size integer)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_size integer := least(greatest(p_size, 1), 100);
begin
  perform public.require_reviewer();
  return (
    with hits as materialized (
      select r.id, r.status, r.payload, r.reason, r.created_at, s.id as startup_id, s.name
      from public.requests r join public.startups s on s.id = r.startup_id
      where r.type = 'profile_change' and r.status in ('pending', 'accepted', 'rejected')
        and (p_id is null or r.id = p_id)
        and (p_q is null or strpos(lower(s.name), lower(p_q)) > 0)
    )
    select jsonb_build_object('total', (select count(*) from hits), 'rows', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'startup', x.name, 'founder', public.applications_founder_name(x.startup_id), 'status', x.status,
                                          'key', x.payload ->> 'key', 'field', x.payload ->> 'field', 'from', x.payload ->> 'from', 'to', x.payload ->> 'to',
                                          'reason', x.reason, 'created_at', x.created_at)
                       order by x.status <> 'pending', x.created_at desc, x.id)
      from (select * from hits h order by h.status <> 'pending', h.created_at desc, h.id limit v_size offset (greatest(p_page, 1) - 1) * v_size) x), '[]'::jsonb))
  );
end;
$$;

-- Approve: the new value (or file) goes live in the same transaction. The column checks run again.
-- Reject: the reason is saved and shown to the startup; the profile stays as it is.
create function public.admin_decide_profile_edit(p_id uuid, p_approve boolean, p_reason text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_req     public.requests;
  v_startup public.startups;
  v_app     uuid;
  v_reason  text := btrim(coalesce(p_reason, ''));
  v_key     text;
  v_file    jsonb;
  v_answer  jsonb;
begin
  perform public.require_reviewer();
  if p_approve is null then raise exception 'invalid_input'; end if;
  if not p_approve and char_length(v_reason) not between 5 and 300 then raise exception 'reason_required'; end if;

  -- Lock the startup first, then the request (same order as save_startup_profile).
  select s.* into v_startup from public.startups s
  where s.id = (select r.startup_id from public.requests r where r.id = p_id and r.type = 'profile_change') for update;
  if v_startup.id is null then return jsonb_build_object('result', 'not_found'); end if;
  select * into v_req from public.requests r where r.id = p_id for update;
  if v_req.status = 'withdrawn' then return jsonb_build_object('result', 'withdrawn'); end if;
  if v_req.status <> 'pending' then return jsonb_build_object('result', 'already_decided'); end if;
  v_key := v_req.payload ->> 'key';

  if p_approve then
    if v_key = 'name' then
      update public.startups s set name = v_req.payload ->> 'value' where s.id = v_startup.id;
    elsif v_key = 'category' then
      update public.startups s set category = v_req.payload ->> 'value' where s.id = v_startup.id;
    elsif v_key = 'stage' then
      update public.startups s set stage = v_req.payload ->> 'value' where s.id = v_startup.id;
    elsif v_key in ('doc:coi', 'doc:pan', 'doc:gst', 'doc:dpiit') then
      v_file := v_req.payload -> 'value';
      -- Never point a startup's record at somebody else's file.
      if split_part(coalesce(v_file ->> 'path', ''), '/', 1) <> v_startup.owner_id::text then raise exception 'invalid_path'; end if;
      -- AmpliNxt has just checked this file, so it is saved as verified.
      insert into public.startup_documents as d (startup_id, doc_type, storage_path, file_name, size_bytes, mime_type, status, scan_status, verified_by, verified_at, uploaded_at)
      values (v_startup.id, substr(v_key, 5), v_file ->> 'path', v_file ->> 'name', (v_file ->> 'size')::integer, v_file ->> 'mime',
              'verified', 'pending', (select auth.uid()), now(), v_req.created_at)
      on conflict (startup_id, doc_type) do update
        set storage_path = excluded.storage_path, file_name = excluded.file_name, size_bytes = excluded.size_bytes, mime_type = excluded.mime_type,
            status = 'verified', scan_status = 'pending', reject_reason = null, requested_note = null,
            verified_by = excluded.verified_by, verified_at = excluded.verified_at, uploaded_at = excluded.uploaded_at;

      -- If the application was waiting for documents: refresh the list, or go back to review when all are in.
      select a.id into v_app from public.applications a where a.startup_id = v_startup.id and a.status = 'documents_requested' for update;
      if v_app is not null then
        if public.applications_refresh_documents_note(v_app) is null then
          update public.applications a set status = 'under_review' where a.id = v_app;
        end if;
      end if;
    else
      raise exception 'unknown_field';
    end if;
  end if;

  update public.requests r
  set status = case when p_approve then 'accepted' else 'rejected' end, reason = case when p_approve then null else v_reason end,
      decided_by = (select auth.uid()), decided_at = now()
  where r.id = p_id;

  v_answer := public.applications_tell_startup(v_startup.id, 'application', case when p_approve then 'check_circle' else 'cancel' end,
    case when p_approve then 'Profile change approved' else 'Profile change rejected' end,
    case when p_approve then (v_req.payload ->> 'field') || ': the new value is now on your profile.'
         else (v_req.payload ->> 'field') || ' stays as it was. Reason: ' || v_reason end, '/startup/profile');
  perform public.write_audit(case when p_approve then 'profile_change.approved' else 'profile_change.rejected' end, 'requests', p_id::text,
    jsonb_strip_nulls(jsonb_build_object('summary', (v_answer ->> 'startup') || ': ' || (v_req.payload ->> 'field') || ', '
      || coalesce(nullif(v_req.payload ->> 'from', ''), 'empty') || ' → ' || (v_req.payload ->> 'to'), 'reason', case when not p_approve then v_reason end)));
  return v_answer || jsonb_build_object('field', v_req.payload ->> 'field');
end;
$$;

-- Where the file of a document change is stored, after writing who opened it. NULL = not a file change.
create function public.admin_open_profile_edit_document(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v record;
begin
  perform public.require_reviewer();
  select r.payload, s.name into v
  from public.requests r join public.startups s on s.id = r.startup_id
  where r.id = p_id and r.type = 'profile_change' and r.status in ('pending', 'accepted', 'rejected') and r.payload ->> 'key' like 'doc:%'
    and split_part(r.payload #>> '{value,path}', '/', 1) = s.owner_id::text;
  if v.payload is null then return null; end if;
  perform public.write_audit('profile_change.document_opened', 'requests', p_id::text,
    jsonb_build_object('summary', v.name || ': ' || (v.payload ->> 'field')));
  return jsonb_build_object('path', v.payload #>> '{value,path}', 'name', v.payload #>> '{value,name}');
end;
$$;


-- ---------------------------------------------------------------------------
-- 8. Who may call: signed-in people (each function then checks the role). Never `anon`.
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_application_tab_counts()', 'admin_application_filter_options()',
    'admin_list_applications(uuid, text, text, text, integer, integer)', 'admin_open_application(uuid)',
    'admin_shortlist_application(uuid)', 'admin_request_documents(uuid, text[], text)', 'admin_reject_application(uuid, text)',
    'admin_verify_startup_document(uuid, text, boolean)', 'admin_open_startup_document(uuid, text)',
    'admin_list_rounds(uuid, text, integer, integer)', 'admin_schedule_round(uuid, text, timestamptz, integer, text)',
    'admin_record_round_result(uuid, text, text, text)', 'admin_list_final_decisions(uuid, text, text, integer, integer)',
    'admin_decide_application(uuid, text, text, date)', 'admin_list_onboarding(uuid, text, integer, integer)',
    'admin_verify_onboarding(uuid)', 'admin_reject_onboarding_documents(uuid, text[], text)',
    'admin_open_onboarding_document(uuid, text)', 'admin_add_onboarding_template(text, text, text)',
    'admin_list_profile_edits(uuid, text, integer, integer)', 'admin_decide_profile_edit(uuid, boolean, text)',
    'admin_open_profile_edit_document(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- Helpers: nobody calls them directly.
  foreach f in array array[
    'applications_ist_text(timestamptz)', 'applications_doc_name(text)', 'applications_founder_name(uuid)', 'applications_lock(uuid)',
    'applications_tell_startup(uuid, text, text, text, text, text)', 'applications_refresh_documents_note(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end;
$$;


-- ---------------------------------------------------------------------------
-- 9. The Viewer has no access to Applications (Superadmin PRD §4.2), but the first migration let
--     every team role read these tables directly (founder contacts, documents, meeting links).
--     Now only Super Admin and Reviewer can. The Viewer's Dashboard and Reports use functions.
-- ---------------------------------------------------------------------------
alter policy startups_select_admin             on public.startups             using ((select public.can_review()));
alter policy startup_team_select_admin         on public.startup_team         using ((select public.can_review()));
alter policy startup_documents_select_admin    on public.startup_documents    using ((select public.can_review()));
alter policy applications_select_admin         on public.applications         using ((select public.can_review()));
alter policy application_events_select_admin   on public.application_events   using ((select public.can_review()));
alter policy selection_rounds_select_admin     on public.selection_rounds     using ((select public.can_review()));
alter policy onboarding_documents_select_admin on public.onboarding_documents using ((select public.can_review()));
