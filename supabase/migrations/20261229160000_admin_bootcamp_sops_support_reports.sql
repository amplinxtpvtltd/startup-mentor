-- ============================================================================
-- 20261229160000_admin_bootcamp_sops_support_reports.sql
--
-- Superadmin panel: Boot Camp, SOPs, Support inbox and Reports
-- (Superadmin PRD §6.5, §6.8, §3 "Support messages", §6.9, §9).
--
-- Same pattern as admin_core: role check first, a change and its audit row in one transaction,
-- a refusal the screen explains is a returned word, "not allowed" is error 42501.
-- Boot Camp, SOPs and Support: Super Admin only. Reports: Super Admin and Viewer may look,
-- only the Super Admin may export (PRD open question 4: Viewer export stays denied).
--
-- It also closes gaps in earlier files: Boot Camp tables were readable by every team role, and a
-- support message could be marked "replied" (or sent in as "replied") without any reply.
--
-- Depends on: foundation, startup_registration, mentors, requests_mentoring,
--   bootcamp_investors_sops, storage, admin_access.
-- Rollback: drop the functions below; drop the four new columns of support_messages; put back the
--   grants and policies of support_messages (foundation §8) and of the two Boot Camp tables
--   (bootcamp_investors_sops §1, §2). Take a pg_dump first: stored replies are lost with the columns.
-- ============================================================================


-- ===========================================================================
-- BOOT CAMP (SA-15)
-- ===========================================================================

-- Only the Super Admin works with Boot Camp (PRD §4.2). Startups keep their own view and row policy.
drop policy bootcamp_sessions_select_admin on public.bootcamp_sessions;
create policy bootcamp_sessions_select_super_admin on public.bootcamp_sessions
  for select to authenticated using ((select public.is_super_admin()));

drop policy bootcamp_registrations_select_admin on public.bootcamp_registrations;
create policy bootcamp_registrations_select_super_admin on public.bootcamp_registrations
  for select to authenticated using ((select public.is_super_admin()));

-- ---------------------------------------------------------------------------
-- 1. Lists. "Registered" counts seats only: the waitlist and cancelled places are left out.
-- ---------------------------------------------------------------------------
create function public.admin_list_bootcamp_sessions()
returns table (id uuid, topic text, starts_at timestamptz, duration_minutes smallint, capacity integer,
               meeting_link text, published boolean, registered bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_super_admin();
  return query
    select b.id, b.topic, b.starts_at, b.duration_minutes, b.capacity, b.meeting_link, b.published,
           (select count(*) from public.bootcamp_registrations r where r.session_id = b.id and r.status = 'registered')
    from public.bootcamp_sessions b
    order by b.starts_at desc, b.created_at desc;
end;
$$;

-- The startups that hold a seat in one session, with the primary contact's name. No email or phone.
create function public.admin_bootcamp_registrations(p_session_id uuid)
returns table (startup_id uuid, startup_name text, founder_name text, registered_at timestamptz, attended boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_super_admin();
  return query
    select s.id, s.name, p.full_name, r.registered_at, coalesce(r.attended, false)
    from public.bootcamp_registrations r
    join public.startups s on s.id = r.startup_id
    join public.profiles p on p.id = s.owner_id
    where r.session_id = p_session_id and r.status = 'registered'
    order by s.name, s.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. announce_bootcamp_session(session): bell notification for every onboarded startup with an
--    active account, and their email addresses for the email the server sends (Startup PRD §7.2).
--    The meeting link is never put in either: startups see it 15 minutes before the start.
--    Internal: only the two functions below call it.
-- ---------------------------------------------------------------------------
create function public.announce_bootcamp_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.bootcamp_sessions;
  v_person  record;
  v_emails  jsonb := '[]'::jsonb;
begin
  select * into v_session from public.bootcamp_sessions b where b.id = p_session_id;
  for v_person in
    select p.id, p.email
    from public.startups s join public.profiles p on p.id = s.owner_id
    where s.access_state = 'ONBOARDED' and p.status = 'active'
  loop
    perform public.notify_user(v_person.id, 'program', 'school', 'New Boot Camp session: ' || v_session.topic,
      to_char(v_session.starts_at at time zone 'Asia/Kolkata', 'Dy, FMDD Mon YYYY, FMHH12:MI AM') || ' IST · '
        || v_session.duration_minutes || ' minutes. Register to take a seat.',
      '/startup/boot-camp');
    v_emails := v_emails || to_jsonb(v_person.email);
  end loop;
  return v_emails;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Create and publish. The table's own checks refuse a wrong length, duration, number of seats or link.
--    Both return the addresses to email (empty for a draft).
-- ---------------------------------------------------------------------------
create function public.admin_create_bootcamp_session(
  p_topic text, p_speaker_name text, p_speaker_role text, p_starts_at timestamptz, p_duration integer,
  p_capacity integer, p_meeting_link text, p_published boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.require_super_admin();
  if p_starts_at is null or p_starts_at <= now() then
    raise exception 'starts_in_past';
  end if;
  insert into public.bootcamp_sessions
    (topic, speaker_name, speaker_role, starts_at, duration_minutes, capacity, meeting_link, published, created_by)
  values (btrim(p_topic), nullif(btrim(p_speaker_name), ''), nullif(btrim(p_speaker_role), ''), p_starts_at,
          p_duration, p_capacity, nullif(btrim(p_meeting_link), ''), coalesce(p_published, false), (select auth.uid()))
  returning id into v_id;
  perform public.write_audit('bootcamp.created', 'bootcamp_sessions', v_id::text,
    jsonb_build_object('summary', btrim(p_topic) || ' · ' || p_capacity || ' seats · ' || case when p_published then 'published' else 'draft' end));
  return jsonb_build_object('id', v_id,
    'emails', case when p_published then public.announce_bootcamp_session(v_id) else '[]'::jsonb end);
end;
$$;

-- outcome: 'ok', 'not_found', 'already_published' or 'already_started'.
create function public.admin_publish_bootcamp_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.bootcamp_sessions;
begin
  perform public.require_super_admin();
  select * into v_session from public.bootcamp_sessions b where b.id = p_session_id for update;
  if v_session.id is null then return jsonb_build_object('outcome', 'not_found'); end if;
  if v_session.published then return jsonb_build_object('outcome', 'already_published'); end if;
  if v_session.starts_at <= now() then return jsonb_build_object('outcome', 'already_started'); end if;
  update public.bootcamp_sessions b set published = true where b.id = p_session_id;
  perform public.write_audit('bootcamp.published', 'bootcamp_sessions', p_session_id::text,
    jsonb_build_object('summary', v_session.topic));
  return jsonb_build_object('outcome', 'ok', 'topic', v_session.topic, 'starts_at', v_session.starts_at,
    'duration_minutes', v_session.duration_minutes, 'emails', public.announce_bootcamp_session(p_session_id));
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Attendance: the full list of ticks of one session. Startup number i of the first list has tick
--    number i of the second. Returns 'ok', 'not_found', 'not_started' or 'not_registered'
--    (a startup in the list holds no seat; then nothing is saved).
-- ---------------------------------------------------------------------------
create function public.admin_save_bootcamp_attendance(p_session_id uuid, p_startup_ids uuid[], p_attended boolean[])
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.bootcamp_sessions;
  v_total   integer := cardinality(p_startup_ids);
begin
  perform public.require_super_admin();
  if v_total is null or v_total = 0 or v_total is distinct from cardinality(p_attended) or array_position(p_attended, null) is not null then
    raise exception 'bad_attendance';
  end if;
  select * into v_session from public.bootcamp_sessions b where b.id = p_session_id for update;
  if v_session.id is null then return 'not_found'; end if;
  if not v_session.published or v_session.starts_at > now() then return 'not_started'; end if;
  if (select count(*) from public.bootcamp_registrations r
      where r.session_id = p_session_id and r.status = 'registered' and r.startup_id = any (p_startup_ids)) <> v_total then
    return 'not_registered';
  end if;

  update public.bootcamp_registrations r
  set attended = x.attended, attendance_marked_by = (select auth.uid()), attendance_marked_at = now()
  from unnest(p_startup_ids, p_attended) as x(startup_id, attended)
  where r.session_id = p_session_id and r.startup_id = x.startup_id;

  perform public.write_audit('bootcamp.attendance_saved', 'bootcamp_sessions', p_session_id::text,
    jsonb_build_object('summary', v_session.topic || ' · ' || cardinality(array_positions(p_attended, true)) || ' of ' || v_total || ' attended'));
  return 'ok';
end;
$$;


-- ===========================================================================
-- SOPs (SA-18). The list is read from the table (its policy: Super Admin only).
-- The server uploads the PDF to the private bucket `sop` first, then calls admin_save_sop.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 5. Create (p_id NULL) or update. No file on update = keep the current one.
--    outcome: 'ok', 'not_found' or 'same_version'. The row lock makes two admins saving at once wait
--    for each other, so both cannot save the same new version. `old_path` = the replaced file, which
--    the server then removes from storage.
-- ---------------------------------------------------------------------------
create function public.admin_save_sop(p_id uuid, p_title text, p_version text, p_status text, p_file_path text, p_file_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.sops;
  v_id  uuid := p_id;
begin
  perform public.require_super_admin();
  -- Only names the server makes itself: a random id and ".pdf".
  if p_file_path is not null and p_file_path !~ '^[0-9a-f-]{36}\.pdf$' then
    raise exception 'bad_path';
  end if;
  if p_id is null then
    insert into public.sops (title, version, status, file_path, file_name, updated_by)
    values (btrim(p_title), btrim(p_version), p_status, p_file_path, p_file_name, (select auth.uid()))
    returning id into v_id;
  else
    select * into v_old from public.sops s where s.id = p_id for update;
    if v_old.id is null then return jsonb_build_object('outcome', 'not_found'); end if;
    if lower(v_old.version) = lower(btrim(p_version)) then return jsonb_build_object('outcome', 'same_version'); end if;
    update public.sops s
    set title = btrim(p_title), version = btrim(p_version), status = p_status, updated_by = (select auth.uid()),
        file_path = coalesce(p_file_path, s.file_path),
        file_name = case when p_file_path is null then s.file_name else p_file_name end
    where s.id = p_id;
  end if;
  perform public.write_audit(case when p_id is null then 'sop.uploaded' else 'sop.updated' end, 'sops', v_id::text,
    jsonb_build_object('summary', btrim(p_title) || ' · ' || case when p_id is null then '' else v_old.version || ' → ' end
      || btrim(p_version) || ' · ' || p_status));
  return jsonb_build_object('outcome', 'ok', 'old_path', case when p_file_path is not null then v_old.file_path end);
end;
$$;

-- False when the SOP no longer exists. Publishing a published SOP again changes nothing.
create function public.admin_publish_sop(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.sops;
begin
  perform public.require_super_admin();
  select * into v from public.sops s where s.id = p_id for update;
  if v.id is null then return false; end if;
  if v.status = 'draft' then
    update public.sops s set status = 'published', updated_by = (select auth.uid()) where s.id = p_id;
    perform public.write_audit('sop.published', 'sops', p_id::text, jsonb_build_object('summary', v.title || ' · ' || v.version));
  end if;
  return true;
end;
$$;

-- Deletes the row (startups lose access at once) and returns the file to remove from storage.
-- NULL when the SOP no longer exists.
create function public.admin_delete_sop(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.sops;
begin
  perform public.require_super_admin();
  delete from public.sops s where s.id = p_id returning * into v;
  if v.id is null then return null; end if;
  perform public.write_audit('sop.deleted', 'sops', p_id::text,
    jsonb_build_object('summary', v.title || ' · ' || v.version || ' · was ' || v.status));
  return v.file_path;
end;
$$;


-- ===========================================================================
-- SUPPORT INBOX (SA-05)
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 6. The reply is kept with the message. The two `reply_claimed_*` columns say who is sending a reply
--    right now, so two admins cannot email the same person at the same moment.
-- ---------------------------------------------------------------------------
alter table public.support_messages
  add column reply            text check (reply is null or char_length(reply) between 1 and 1000),
  add column replied_at       timestamptz,
  add column reply_claimed_by uuid references public.profiles (id),
  add column reply_claimed_at timestamptz;

-- Status and reply change only through the functions below. A sender may fill in only their own
-- message, so nobody can send one that already says "replied".
drop policy support_messages_update_super_admin on public.support_messages;
revoke insert, update on table public.support_messages from authenticated;
revoke update (status, handled_by) on table public.support_messages from authenticated;
grant insert (sender_id, sender_role, page, message) on table public.support_messages to authenticated;

-- ---------------------------------------------------------------------------
-- 7. The inbox: Open first, then newest first. p_status 'open' | 'replied' | NULL. The database word
--    'new' is "Open" on the screen; anything else counts as answered.
-- ---------------------------------------------------------------------------
create function public.admin_support_messages(p_status text, p_role public.app_role, p_page integer, p_size integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_size integer := least(greatest(p_size, 1), 100);
begin
  perform public.require_super_admin();
  return jsonb_build_object(
    'total', (select count(*) from public.support_messages m
              where (p_status is null or (m.status = 'new') = (p_status = 'open')) and (p_role is null or m.sender_role = p_role)),
    'rows', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.open desc, x.created_at desc, x.id)
      from (select m.id, p.full_name as name, s.name as startup, m.sender_role as role, m.page, m.message,
                   m.status = 'new' as open, m.created_at
            from public.support_messages m
            join public.profiles p on p.id = m.sender_id
            left join public.startups s on s.owner_id = m.sender_id
            where (p_status is null or (m.status = 'new') = (p_status = 'open')) and (p_role is null or m.sender_role = p_role)
            order by (m.status = 'new') desc, m.created_at desc, m.id
            limit v_size offset (greatest(p_page, 1) - 1) * v_size) x), '[]'::jsonb));
end;
$$;

-- One message with the sender's email and the stored reply. NULL when the id is unknown.
create function public.admin_support_message(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_super_admin();
  return (
    select jsonb_build_object('id', m.id, 'name', p.full_name, 'startup', s.name, 'role', m.sender_role, 'page', m.page,
             'message', m.message, 'open', m.status = 'new', 'created_at', m.created_at,
             'email', p.email, 'reply', m.reply, 'replied_at', m.replied_at)
    from public.support_messages m
    join public.profiles p on p.id = m.sender_id
    left join public.startups s on s.owner_id = m.sender_id
    where m.id = p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. A reply is sent in three steps: start (claim the message) → the server sends the email → finish.
--    The message becomes Replied only in `finish` with p_sent = true, so a failed email leaves it Open.
--    A claim older than 2 minutes counts as abandoned (the server stopped half-way).
-- ---------------------------------------------------------------------------
-- outcome: 'ok' (with who to email), 'not_found', 'already_replied' or 'busy'.
create function public.admin_support_start_reply(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.support_messages;
begin
  perform public.require_super_admin();
  select * into v from public.support_messages m where m.id = p_id for update;
  if v.id is null then return jsonb_build_object('outcome', 'not_found'); end if;
  if v.status <> 'new' then return jsonb_build_object('outcome', 'already_replied'); end if;
  if v.reply_claimed_at > now() - interval '2 minutes' then return jsonb_build_object('outcome', 'busy'); end if;
  update public.support_messages m set reply_claimed_by = (select auth.uid()), reply_claimed_at = now() where m.id = p_id;
  return (select jsonb_build_object('outcome', 'ok', 'email', p.email, 'name', p.full_name, 'message', v.message)
          from public.profiles p where p.id = v.sender_id);
end;
$$;

create function public.admin_support_finish_reply(p_id uuid, p_reply text, p_sent boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v      public.support_messages;
  v_name text;
begin
  perform public.require_super_admin();
  select * into v from public.support_messages m where m.id = p_id for update;
  -- Only the person who started this reply may finish it.
  if v.id is null or v.status <> 'new' or v.reply_claimed_by is distinct from (select auth.uid()) then
    raise exception 'not_claimed';
  end if;
  if p_sent is not true then
    update public.support_messages m set reply_claimed_by = null, reply_claimed_at = null where m.id = p_id;
    return;
  end if;

  -- An empty reply becomes '' here, which the column's own check refuses.
  update public.support_messages m
  set status = 'replied', reply = coalesce(btrim(p_reply), ''), replied_at = now(), handled_by = (select auth.uid()),
      reply_claimed_by = null, reply_claimed_at = null
  where m.id = p_id;
  select p.full_name into v_name from public.profiles p where p.id = v.sender_id;
  perform public.write_audit('support.replied', 'support_messages', p_id::text, jsonb_build_object('summary', 'Reply to ' || v_name));
  -- The bell opens a page that exists in the sender's own portal (investors have no portal yet: no link).
  perform public.notify_user(v.sender_id, 'support', 'support_agent', 'AmpliNxt answered your support message',
    'We also sent this to your email: ' || btrim(p_reply),
    case v.sender_role when 'startup' then '/startup/dashboard' when 'mentor' then '/mentor/dashboard' end);
end;
$$;


-- ===========================================================================
-- REPORTS (SA-19, Reports tab)
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 9. Does a startup (its cohort and innovation domains) match the filters? NULL filter = all.
--    Cohort status: "completed" once the cohort's end date has passed (IST), "active" until then.
-- ---------------------------------------------------------------------------
create function public.report_matches(p_cohort_id uuid, p_domains text[], p_cohort uuid, p_phase text, p_domain text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (p_cohort is null or p_cohort_id = p_cohort)
    and (p_domain is null or p_domain = any (p_domains))
    and (p_phase is null or exists (
      select 1 from public.cohorts c
      where c.id = p_cohort_id
        and (c.end_date < (now() at time zone 'Asia/Kolkata')::date) = (p_phase = 'completed'))), false)
$$;

-- ---------------------------------------------------------------------------
-- 10. The rows of a report: [{ id, cells: [name, number, ...] }]. Internal: the two functions below
--     check the role. p_days NULL = all time. Names and counts only, never contact details.
--       applications  cohort · applications received in the period
--       sessions      mentor · sessions · completed · cancelled (by session date; a period ends now, so
--                     future sessions count only in "all time"). Completed = not cancelled and already
--                     over, the same rule the startup and mentor portals use for "ended".
--       capacity      active mentor · matching open startups · maximum · free places. A picture of now, so
--                     the period is ignored. Free places always count ALL the mentor's open startups.
-- ---------------------------------------------------------------------------
create function public.report_rows(p_report text, p_cohort uuid, p_phase text, p_domain text, p_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_since timestamptz := case when p_days is null then '-infinity' else now() - make_interval(days => p_days) end;
  v_rows  jsonb;
begin
  if p_phase is not null and p_phase not in ('active', 'completed') then
    raise exception 'bad_filter';
  end if;

  if p_report = 'applications' then
    select jsonb_agg(jsonb_build_object('id', x.id, 'cells', jsonb_build_array(x.name, x.n)) order by x.start_date desc, x.name)
    into v_rows
    from (select c.id, c.name, c.start_date, count(*) as n
          from public.applications a
          join public.cohorts c on c.id = a.cohort_id
          join public.startups s on s.id = a.startup_id
          where a.submitted_at >= v_since and public.report_matches(a.cohort_id, s.domains, p_cohort, p_phase, p_domain)
          group by c.id) x;

  elsif p_report = 'sessions' then
    select jsonb_agg(jsonb_build_object('id', x.id, 'cells', jsonb_build_array(x.full_name, x.total, x.completed, x.cancelled)) order by x.full_name, x.id)
    into v_rows
    from (select m.id, p.full_name, count(*) as total,
                 count(*) filter (where e.status = 'completed'
                   or (e.status = 'scheduled' and e.starts_at + make_interval(mins => e.duration_minutes) < now())) as completed,
                 count(*) filter (where e.status = 'cancelled') as cancelled
          from public.sessions e
          join public.mentor_assignments a on a.id = e.assignment_id
          join public.startups s on s.id = a.startup_id
          join public.mentors m on m.id = a.mentor_id
          join public.profiles p on p.id = m.profile_id
          where e.starts_at >= v_since and (p_days is null or e.starts_at <= now())
            and public.report_matches(s.cohort_id, s.domains, p_cohort, p_phase, p_domain)
          group by m.id, p.full_name) x;

  elsif p_report = 'capacity' then
    select jsonb_agg(jsonb_build_object('id', x.id, 'cells', jsonb_build_array(x.full_name, x.matching, x.capacity, greatest(x.capacity - x.open, 0))) order by x.full_name, x.id)
    into v_rows
    from (select m.id, p.full_name, m.capacity,
                 count(a.id) as open,
                 count(a.id) filter (where public.report_matches(s.cohort_id, s.domains, p_cohort, p_phase, p_domain)) as matching
          from public.mentors m
          join public.profiles p on p.id = m.profile_id
          left join public.mentor_assignments a on a.mentor_id = m.id and a.status <> 'ended'
          left join public.startups s on s.id = a.startup_id
          where m.status = 'active'
          group by m.id, p.full_name) x
    -- With a filter on, a mentor without a matching startup is left out.
    where x.matching > 0 or (p_cohort is null and p_phase is null and p_domain is null);

  else
    raise exception 'bad_report';
  end if;
  return coalesce(v_rows, '[]'::jsonb);
end;
$$;

-- Stops with "not_allowed" unless the caller may look at reports: Super Admin or Viewer (PRD §4.2).
create function public.require_report_reader()
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not coalesce(public.auth_role() in ('super_admin', 'viewer'), false) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;

-- Choices for the Cohort and Domain filters.
create function public.admin_report_options()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_report_reader();
  return jsonb_build_object(
    'cohorts', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.start_date desc, c.name) from public.cohorts c), '[]'::jsonb),
    'domains', coalesce((select jsonb_agg(x.domain order by x.domain)
                         from (select distinct unnest(s.domains) as domain from public.startups s where s.access_state <> 'REGISTERING') x), '[]'::jsonb));
end;
$$;

create function public.admin_report(p_report text, p_cohort uuid, p_phase text, p_domain text, p_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_report_reader();
  return public.report_rows(p_report, p_cohort, p_phase, p_domain, p_days);
end;
$$;

-- The same rows for a file. Super Admin only, and every export is written to the audit log (PRD §9).
create function public.admin_export_report(p_report text, p_cohort uuid, p_phase text, p_domain text, p_days integer, p_format text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows jsonb;
begin
  perform public.require_super_admin();
  if p_format is null or p_format not in ('csv', 'xlsx') then
    raise exception 'bad_format';
  end if;
  v_rows := public.report_rows(p_report, p_cohort, p_phase, p_domain, p_days);
  perform public.write_audit('report.exported', 'reports', p_report, jsonb_build_object(
    'summary', concat_ws(' · ',
      case p_report when 'applications' then 'Applications by cohort' when 'sessions' then 'Mentoring sessions' else 'Mentor capacity' end
        || ' as ' || case p_format when 'csv' then 'CSV' else 'Excel' end,
      jsonb_array_length(v_rows) || ' rows',
      (select 'cohort ' || c.name from public.cohorts c where c.id = p_cohort),
      p_phase || ' cohorts', 'domain ' || p_domain, 'last ' || p_days || ' days'),
    'format', p_format, 'rows', jsonb_array_length(v_rows)));
  return v_rows;
end;
$$;


-- ---------------------------------------------------------------------------
-- 11. Who may call: signed-in people (each function then checks the role). Never `anon`.
--     The internal helpers cannot be called from outside at all.
-- ---------------------------------------------------------------------------
revoke all on function public.announce_bootcamp_session(uuid)                       from public, anon, authenticated;
revoke all on function public.report_matches(uuid, text[], uuid, text, text)        from public, anon, authenticated;
revoke all on function public.report_rows(text, uuid, text, text, integer)          from public, anon, authenticated;
revoke all on function public.require_report_reader()                               from public, anon, authenticated;
do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_list_bootcamp_sessions()', 'admin_bootcamp_registrations(uuid)',
    'admin_create_bootcamp_session(text, text, text, timestamptz, integer, integer, text, boolean)',
    'admin_publish_bootcamp_session(uuid)', 'admin_save_bootcamp_attendance(uuid, uuid[], boolean[])',
    'admin_save_sop(uuid, text, text, text, text, text)', 'admin_publish_sop(uuid)', 'admin_delete_sop(uuid)',
    'admin_support_messages(text, public.app_role, integer, integer)', 'admin_support_message(uuid)',
    'admin_support_start_reply(uuid)', 'admin_support_finish_reply(uuid, text, boolean)',
    'admin_report_options()', 'admin_report(text, uuid, text, text, integer)',
    'admin_export_report(text, uuid, text, text, integer, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
