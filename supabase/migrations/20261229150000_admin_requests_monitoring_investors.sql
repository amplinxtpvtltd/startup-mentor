-- ============================================================================
-- 20261229150000_admin_requests_monitoring_investors.sql
--
-- Superadmin panel: Requests (SA-01 to SA-04), Monitoring (SA-16, SA-06) and Investor Connect (SA-17).
-- Superadmin PRD §3 (connection rule), §6.6, §6.7, §8, §9.
--
-- What it creates (no table is changed):
--   admin_request_rows (view)       one row per request with every name; used only by the functions below
--   admin_list_requests             the inbox: filters, search, paging, counts
--   admin_get_request               one request with everything the detail page shows
--   admin_accept_request            accept: assigns the mentor, books / moves / cancels the session, books the intro
--   admin_reject_request            reject, or "Not this time" for an offer
--   admin_set_session_link          adds or changes the meeting link later
--   admin_monitoring_mentors, admin_mentor_monitoring, admin_session_feedback
--   admin_investor_connect, admin_add_investor, admin_share_startup_profiles
--
-- Rules:
--   * Super Admin only. A Reviewer is refused until PRD open question 4 is answered (same as rbac.ts).
--   * A decision, what it creates, the bell notifications and the audit row are saved together or not at all.
--   * A startup never learns that a mentor offered: it is only told that a mentor was assigned.
--   * No notice contains contact details, or the meeting link (it opens in the portal 15 minutes before).
--
-- Decisions return {"outcome": "...", "notices": [...]}. The server emails each notice with the same
-- words as the bell notification, so the two never disagree (System Design §9).
--
-- Depends on: all earlier migrations (admin_access, admin_core).
-- Rollback: drop the functions below, then the view admin_request_rows. Decisions already made stay valid.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. Small helpers. Not callable from a browser.
-- ---------------------------------------------------------------------------

-- "Mon, 21 Dec 2026, 5:30 PM IST": every time a person reads is Indian time.
create function public.ist_text(p_at timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(p_at at time zone 'Asia/Kolkata', 'Dy, FMDD Mon YYYY, FMHH12:MI AM') || ' IST'
$$;

-- Adds the bell notification and returns the same words with the person's address, for the email.
create function public.notify_and_describe(p_user_id uuid, p_category text, p_icon text, p_title text, p_body text, p_href text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.notify_user(p_user_id, p_category, p_icon, p_title, p_body, p_href);
  -- An empty list when the person is unknown: NULL would wipe out the other notices when they are joined.
  return coalesce((select jsonb_build_array(jsonb_build_object('email', p.email, 'name', p.full_name, 'title', p_title, 'body', p_body, 'href', p_href))
                   from public.profiles p where p.id = p_user_id), '[]'::jsonb);
end;
$$;

-- How many startups a mentor has now (assigned and not ended). Compared with mentors.capacity.
create function public.mentor_open_startups(p_mentor_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.mentor_assignments a where a.mentor_id = p_mentor_id and a.status <> 'ended'
$$;


-- ---------------------------------------------------------------------------
-- 2. admin_request_rows: the four kinds of the inbox with their names.
--    A mentor's reschedule / cancel request has no startup_id, so the startup is found through its session.
--    The contact is the founder chosen in registration step 6 (or the first founder).
--    Nobody may read this view directly: it holds contact details.
-- ---------------------------------------------------------------------------
create view public.admin_request_rows
with (security_barrier = true)
as
select
  r.id, r.type, r.status, r.payload, r.reason, r.note, r.sender_id, r.sender_role, r.decided_at, r.created_at, r.session_id,
  st.id as startup_id, st.name as startup_name, st.owner_id as startup_owner,
  c.name as contact_name, c.email as contact_email, c.phone as contact_phone,
  m.id as mentor_id, mp.full_name as mentor_name, m.profile_id as mentor_profile, m.capacity,
  concat_ws(', ', m.designation, m.organisation) as mentor_title,
  i.id as investor_id, ip.full_name as investor_name, i.firm, i.profile_id as investor_profile,
  ip.email as investor_email, ip.phone as investor_phone,
  s.topic as session_topic, s.starts_at as session_at, s.meeting_link as session_link
from public.requests r
left join public.sessions s on s.id = r.session_id
left join public.mentor_assignments sa on sa.id = s.assignment_id
left join public.startups st on st.id = coalesce(r.startup_id, sa.startup_id)
left join lateral (
  select t.name, t.email, t.phone from public.startup_team t
  where t.startup_id = st.id and t.kind = 'founder'
  order by t.position <> coalesce(st.contact_founder_pos, 0), t.position limit 1
) c on true
left join public.mentors m on m.id = r.mentor_id
left join public.profiles mp on mp.id = m.profile_id
left join public.investors i on i.id = r.investor_id
left join public.profiles ip on ip.id = i.profile_id
where r.type in ('session', 'investor_intro', 'offer_to_mentor', 'reschedule_cancel');

revoke all on table public.admin_request_rows from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- 3. Inbox (SA-01). Pending first, then newest. NULL = no filter.
-- ---------------------------------------------------------------------------
create function public.admin_list_requests(
  p_type text, p_status text, p_days integer, p_startup uuid, p_mentor uuid, p_investor uuid, p_q text, p_page integer, p_size integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_size integer := least(greatest(p_size, 1), 100);
  v_q    text := lower(btrim(coalesce(p_q, '')));
begin
  perform public.require_super_admin();
  return (
    with hits as (
      select v.* from public.admin_request_rows v
      where v.type = p_type
        and (p_status is null or v.status = p_status)
        and (p_days is null or v.created_at >= now() - make_interval(days => p_days))
        and (p_startup is null or v.startup_id = p_startup)
        and (p_mentor is null or v.mentor_id = p_mentor)
        and (p_investor is null or v.investor_id = p_investor)
        -- Plain "contains" (no pattern signs), in any of the names.
        and (v_q = '' or strpos(lower(concat_ws(' ', v.startup_name, v.contact_name, v.mentor_name, v.investor_name, v.firm)), v_q) > 0)
    ), page as (
      select f.* from hits f order by f.status <> 'pending', f.created_at desc, f.id
      limit v_size offset (greatest(p_page, 1) - 1) * v_size
    )
    select jsonb_build_object(
      'total', (select count(*) from hits),
      'tab_total', (select count(*) from public.admin_request_rows v where v.type = p_type),
      'pending', (select coalesce(jsonb_object_agg(x.type, x.n), '{}'::jsonb)
                  from (select v.type, count(*) as n from public.admin_request_rows v where v.status = 'pending' group by v.type) x),
      'rows', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', g.id, 'status', g.status, 'created_at', g.created_at, 'payload', g.payload,
                 'startup_id', g.startup_id, 'startup_name', g.startup_name, 'contact_name', g.contact_name,
                 'mentor_id', g.mentor_id, 'mentor_name', g.mentor_name, 'capacity', g.capacity,
                 'assigned', public.mentor_open_startups(g.mentor_id),
                 'investor_id', g.investor_id, 'investor_name', g.investor_name, 'firm', g.firm,
                 'session_topic', g.session_topic
               ) order by g.status <> 'pending', g.created_at desc, g.id), '[]'::jsonb) from page g),
      -- Filter choices: everyone who appears in any tab, so the lists stay the same when the tab changes.
      'startups', (select coalesce(jsonb_agg(jsonb_build_object('id', x.startup_id, 'name', x.startup_name) order by x.startup_name), '[]'::jsonb)
                   from (select distinct v.startup_id, v.startup_name from public.admin_request_rows v where v.startup_id is not null) x),
      'mentors', (select coalesce(jsonb_agg(jsonb_build_object('id', x.mentor_id, 'name', x.mentor_name) order by x.mentor_name), '[]'::jsonb)
                  from (select distinct v.mentor_id, v.mentor_name from public.admin_request_rows v where v.mentor_id is not null) x),
      'investors', (select coalesce(jsonb_agg(jsonb_build_object('id', x.investor_id, 'name', x.investor_name) order by x.investor_name), '[]'::jsonb)
                    from (select distinct v.investor_id, v.investor_name from public.admin_request_rows v where v.investor_id is not null) x)
    )
  );
end;
$$;


-- ---------------------------------------------------------------------------
-- 4. Detail (SA-02). NULL when the id is unknown or is another kind of request.
-- ---------------------------------------------------------------------------
create function public.admin_get_request(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.admin_request_rows%rowtype;
begin
  perform public.require_super_admin();
  select * into v from public.admin_request_rows x where x.id = p_id;
  if v.id is null then return null; end if;

  return jsonb_build_object(
    'id', v.id, 'type', v.type, 'status', v.status, 'created_at', v.created_at, 'payload', v.payload,
    'reason', v.reason, 'note', v.note, 'decided_at', v.decided_at,
    'startup', (select jsonb_build_object('id', st.id, 'name', st.name, 'category', st.category, 'stage', st.stage, 'city', st.hq_city,
                         'problem', st.problem, 'solution', st.solution, 'customer', st.customer, 'traction', st.traction)
                from public.startups st where st.id = v.startup_id),
    'contact', jsonb_build_object('name', v.contact_name, 'email', v.contact_email, 'phone', v.contact_phone),
    'mentor', case when v.mentor_id is not null then
      jsonb_build_object('id', v.mentor_id, 'name', v.mentor_name, 'title', v.mentor_title, 'capacity', v.capacity,
                         'assigned', public.mentor_open_startups(v.mentor_id)) end,
    'investor', case when v.investor_id is not null then
      jsonb_build_object('id', v.investor_id, 'name', v.investor_name, 'firm', v.firm, 'email', v.investor_email, 'phone', v.investor_phone) end,
    'session', case when v.session_id is not null then
      jsonb_build_object('title', v.session_topic, 'starts_at', v.session_at, 'link', v.session_link) end,
    -- First session with this mentor: no open link between the two yet, so accepting also assigns.
    'first_session', not exists (select 1 from public.mentor_assignments a
                                 where a.mentor_id = v.mentor_id and a.startup_id = v.startup_id and a.status <> 'ended'),
    'assigned_mentor', v.status = 'assigned' or exists (select 1 from public.mentor_assignments a where a.source_request_id = v.id),
    -- The meeting as it is NOW (a later request may have moved it). None when it was cancelled.
    'meeting', case when v.status = 'accepted' then coalesce(
      (select jsonb_build_object('starts_at', s.starts_at, 'minutes', s.duration_minutes, 'link', s.meeting_link)
       from public.sessions s
       where s.status <> 'cancelled'
         and (s.source_request_id = v.id or (v.type = 'reschedule_cancel' and v.payload ->> 'kind' = 'reschedule' and s.id = v.session_id))
       limit 1),
      (select jsonb_build_object('starts_at', n.meeting_at, 'minutes', n.duration_minutes, 'link', n.meeting_link)
       from public.investor_intros n where n.request_id = v.id and n.status <> 'cancelled')) end
  );
end;
$$;


-- ---------------------------------------------------------------------------
-- 5. Accept (SA-03). One transaction. Outcomes:
--      ok · not_found · already_decided · mentor_full · time_in_past
--      not_active        the mentor, startup or investor is no longer active
--      session_started   the session to move or cancel has already started, or was cancelled
--
--    Order of the locks: the request first (two admins cannot both decide it), then the mentor
--    (two requests for one mentor wait for each other, so the capacity count is always right).
-- ---------------------------------------------------------------------------
create function public.admin_accept_request(p_id uuid, p_starts_at timestamptz, p_minutes integer, p_link text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin      uuid := (select auth.uid());
  v_link       text := nullif(btrim(coalesce(p_link, '')), '');
  v_req        public.requests%rowtype;
  v            public.admin_request_rows%rowtype;
  v_mentor     public.mentors%rowtype;
  v_session    public.sessions%rowtype;
  v_asg        public.mentor_assignments%rowtype;
  v_new_asg    boolean := false;
  v_agenda     text;
  v_when       text;
  v_who        text;
  v_notices    jsonb := '[]'::jsonb;
begin
  perform public.require_super_admin();

  select * into v_req from public.requests r
  where r.id = p_id and r.type in ('session', 'investor_intro', 'offer_to_mentor', 'reschedule_cancel') for update;
  if v_req.id is null then return jsonb_build_object('outcome', 'not_found'); end if;
  if v_req.status <> 'pending' then return jsonb_build_object('outcome', 'already_decided'); end if;
  select * into v from public.admin_request_rows x where x.id = p_id;

  -- A date and time are needed for everything except an offer and a cancellation.
  if v_req.type in ('session', 'investor_intro') or v_req.payload ->> 'kind' = 'reschedule' then
    if p_starts_at is null or p_minutes is null or p_minutes not between 15 and 180 then raise exception 'invalid_schedule'; end if;
    if v_link is not null and (v_link !~ '^https://' or char_length(v_link) > 500) then raise exception 'invalid_link'; end if;
    if p_starts_at <= now() then return jsonb_build_object('outcome', 'time_in_past'); end if;
    v_when := public.ist_text(p_starts_at) || ' (' || p_minutes || ' minutes)';
  end if;

  -- New sessions, offers and intros need a startup that can still use the portal.
  if v_req.type <> 'reschedule_cancel' and not exists (
    select 1 from public.startups st join public.profiles p on p.id = st.owner_id
    where st.id = v.startup_id and st.access_state = 'ONBOARDED' and p.status = 'active') then
    return jsonb_build_object('outcome', 'not_active');
  end if;

  -- ---- Session request, or a mentor's offer: find or make the mentor <-> startup link ----
  if v_req.type in ('session', 'offer_to_mentor') then
    select * into v_mentor from public.mentors m where m.id = v_req.mentor_id for update;
    if v_mentor.status <> 'active' or not exists (select 1 from public.profiles p where p.id = v_mentor.profile_id and p.status = 'active') then
      return jsonb_build_object('outcome', 'not_active');
    end if;
    v_agenda := btrim(coalesce(v_req.payload ->> 'agenda', ''));

    select * into v_asg from public.mentor_assignments a
    where a.mentor_id = v_mentor.id and a.startup_id = v.startup_id and a.status <> 'ended' for update;
    if v_asg.id is null then
      if public.mentor_open_startups(v_mentor.id) >= v_mentor.capacity then
        return jsonb_build_object('outcome', 'mentor_full');
      end if;
      -- The startup can read its own assignments. So an offer leaves no trace there: no request id and
      -- none of the mentor's note. The request row and the audit log keep the connection for AmpliNxt.
      insert into public.mentor_assignments (mentor_id, startup_id, status, goal, detail, focus, source_request_id, assigned_by)
      values (v_mentor.id, v.startup_id, 'new',
              case when v_req.type = 'session' then left(v_agenda, 200) end,
              case when v_req.type = 'session' then v_agenda end,
              case when v_req.type = 'offer_to_mentor'
                   then array(select jsonb_array_elements_text(coalesce(v_req.payload -> 'focus', '[]'::jsonb))) else '{}'::text[] end,
              case when v_req.type = 'session' then v_req.id end, v_admin)
      returning * into v_asg;
      v_new_asg := true;
      perform public.write_audit('mentor.assigned', 'mentor_assignments', v_asg.id::text,
        jsonb_build_object('summary', v.mentor_name || ' → ' || v.startup_name, 'request_id', v_req.id));
    elsif v_asg.status = 'new' and exists (
      select 1 from public.sessions s where s.assignment_id = v_asg.id and s.status <> 'cancelled' and s.starts_at <= now()) then
      -- A session was already held and the next one is booked: the mentoring is running.
      update public.mentor_assignments a set status = 'active' where a.id = v_asg.id;
    end if;
  end if;

  if v_req.type = 'session' then
    insert into public.sessions (assignment_id, topic, starts_at, duration_minutes, meeting_link, source_request_id, created_by)
    values (v_asg.id, v_agenda, p_starts_at, p_minutes, v_link, v_req.id, v_admin);
    v_notices := v_notices
      || public.notify_and_describe(v.startup_owner, 'mentoring', 'event_available', 'Session booked with ' || v.mentor_name,
           case when v_new_asg then v.mentor_name || ' is now your mentor. ' else '' end || 'Your session is on ' || v_when || '.', '/startup/sessions#upcoming')
      || public.notify_and_describe(v.mentor_profile, 'mentoring', 'event_available',
           case when v_new_asg then 'AmpliNxt assigned ' || v.startup_name || ' to you' else 'New session with ' || v.startup_name end,
           case when v_new_asg then 'Your first session is on ' else 'The session is on ' end || v_when || '. Topic: ' || v_agenda, '/mentor/sessions');

  elsif v_req.type = 'offer_to_mentor' then
    v_notices := v_notices
      || public.notify_and_describe(v.mentor_profile, 'mentoring', 'person_check', 'AmpliNxt assigned ' || v.startup_name || ' to you',
           'You can see the startup in your list. AmpliNxt will set up the first session.', '/mentor/requests/' || v_asg.id);
    -- Told only what happened, not who asked. Nothing new to tell when they were already connected.
    if v_new_asg then
      v_notices := v_notices
        || public.notify_and_describe(v.startup_owner, 'mentoring', 'person_check', v.mentor_name || ' is now your mentor',
             'AmpliNxt assigned this mentor to you. You can request a session.', '/startup/mentors/' || v_mentor.id);
    end if;

  elsif v_req.type = 'investor_intro' then
    if not exists (select 1 from public.investors i join public.profiles p on p.id = i.profile_id
                   where i.id = v_req.investor_id and i.status <> 'blocked' and p.status = 'active') then
      return jsonb_build_object('outcome', 'not_active');
    end if;
    insert into public.investor_intros (request_id, investor_id, startup_id, message, meeting_at, duration_minutes, meeting_link, created_by)
    values (v_req.id, v_req.investor_id, v.startup_id, left(coalesce(v_req.payload ->> 'message', v_req.payload ->> 'note', ''), 1000),
            p_starts_at, p_minutes, v_link, v_admin);
    v_notices := v_notices
      || public.notify_and_describe(v.startup_owner, 'investors', 'handshake', 'Investor meeting arranged',
           'You meet ' || v.investor_name || ' (' || v.firm || ') on ' || v_when || '.', '/startup/investor-connect')
      -- The investor portal does not exist yet, so there is no page to open: the email is what the investor sees.
      || public.notify_and_describe(v.investor_profile, 'investors', 'handshake', 'Your meeting with ' || v.startup_name,
           'AmpliNxt arranged your meeting with ' || v.startup_name || ' on ' || v_when || '. AmpliNxt will send you the meeting link.', null);

  else  -- reschedule_cancel
    select * into v_session from public.sessions s where s.id = v_req.session_id for update;
    if v_session.status <> 'scheduled' or v_session.starts_at <= now() then
      return jsonb_build_object('outcome', 'session_started');
    end if;
    if v_req.payload ->> 'kind' = 'reschedule' then
      update public.sessions s set starts_at = p_starts_at, duration_minutes = p_minutes, meeting_link = v_link where s.id = v_session.id;
      v_notices := v_notices
        || public.notify_and_describe(v.startup_owner, 'mentoring', 'event_repeat', 'New time for your session with ' || v.mentor_name,
             'The session moved from ' || public.ist_text(v_session.starts_at) || ' to ' || v_when || '.', '/startup/sessions#upcoming')
        || public.notify_and_describe(v.mentor_profile, 'mentoring', 'event_repeat', 'New time for your session with ' || v.startup_name,
             'The session moved from ' || public.ist_text(v_session.starts_at) || ' to ' || v_when || '.', '/mentor/sessions');
    else
      -- Both sides can read cancel_reason. The mentor's own reason stays with AmpliNxt (Mentor PRD M-19).
      update public.sessions s set status = 'cancelled', cancelled_at = now(), cancel_reason = 'AmpliNxt cancelled this session after a request.'
      where s.id = v_session.id;
      v_notices := v_notices
        || public.notify_and_describe(v.startup_owner, 'mentoring', 'event_busy', 'Session with ' || v.mentor_name || ' cancelled',
             'AmpliNxt cancelled the session on ' || public.ist_text(v_session.starts_at) || '. You can request another one.', '/startup/sessions')
        || public.notify_and_describe(v.mentor_profile, 'mentoring', 'event_busy', 'Session with ' || v.startup_name || ' cancelled',
             'AmpliNxt cancelled the session on ' || public.ist_text(v_session.starts_at) || '.', '/mentor/sessions?tab=past');
    end if;
  end if;

  update public.requests r
  set status = case when r.type = 'offer_to_mentor' then 'assigned' else 'accepted' end, decided_by = v_admin, decided_at = now()
  where r.id = v_req.id;

  v_who := case when v_req.type = 'investor_intro' then v.investor_name else v.mentor_name end || ' → ' || v.startup_name;
  perform public.write_audit(
    case v_req.type when 'session' then 'request.session_accepted' when 'offer_to_mentor' then 'request.offer_accepted'
                    when 'investor_intro' then 'request.intro_accepted'
                    else case when v_when is null then 'request.cancel_accepted' else 'request.reschedule_accepted' end end,
    'requests', v_req.id::text, jsonb_build_object('summary', v_who || coalesce(' · ' || v_when, '')));
  return jsonb_build_object('outcome', 'ok', 'notices', v_notices);
end;
$$;


-- ---------------------------------------------------------------------------
-- 6. Reject (SA-04). Only the sender is told, with the reason and the note. For an offer the
--    status is "not_this_time" and the startup hears nothing.
-- ---------------------------------------------------------------------------
create function public.admin_reject_request(p_id uuid, p_reason text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_note   text := nullif(btrim(coalesce(p_note, '')), '');
  v_req    public.requests%rowtype;
  v        public.admin_request_rows%rowtype;
  v_title  text;
  v_href   text;
  v_words  text;
begin
  perform public.require_super_admin();
  if char_length(v_reason) not between 1 and 500 or char_length(coalesce(v_note, '')) > 1000 or (v_reason = 'Other' and v_note is null) then
    raise exception 'invalid_reason';
  end if;
  select * into v_req from public.requests r
  where r.id = p_id and r.type in ('session', 'investor_intro', 'offer_to_mentor', 'reschedule_cancel') for update;
  if v_req.id is null then return jsonb_build_object('outcome', 'not_found'); end if;
  if v_req.status <> 'pending' then return jsonb_build_object('outcome', 'already_decided'); end if;
  select * into v from public.admin_request_rows x where x.id = p_id;

  update public.requests r
  set status = case when r.type = 'offer_to_mentor' then 'not_this_time' else 'rejected' end,
      reason = v_reason, note = v_note, decided_by = (select auth.uid()), decided_at = now()
  where r.id = v_req.id;

  v_words := 'Reason: ' || v_reason || case when v_note is null then '.' else '. ' || v_note end;
  case v_req.type
    when 'session' then
      v_title := 'Your session request for ' || v.mentor_name || ' was not accepted'; v_href := '/startup/sessions#requests';
    when 'offer_to_mentor' then
      v_title := 'Your offer to mentor ' || v.startup_name || ': not this time'; v_href := '/mentor/startups?tab=interest';
    when 'investor_intro' then
      v_title := 'Your request to meet ' || v.startup_name || ' was not accepted'; v_href := null;   -- no investor portal yet
    else
      -- Today only a mentor can ask this; the PRD (§3) also allows a startup, so both are handled.
      v_title := 'Your request about the session with ' || case when v_req.sender_role = 'startup' then v.mentor_name else v.startup_name end || ' was not accepted';
      v_href := case when v_req.sender_role = 'startup' then '/startup/sessions' else '/mentor/sessions' end;
      v_words := v_words || ' The session stays as planned.';
  end case;

  perform public.write_audit(
    case v_req.type when 'session' then 'request.session_rejected' when 'offer_to_mentor' then 'request.offer_not_this_time'
                    when 'investor_intro' then 'request.intro_rejected' else 'request.change_rejected' end,
    'requests', v_req.id::text,
    jsonb_build_object('summary', case when v_req.type = 'investor_intro' then v.investor_name else v.mentor_name end || ' → ' || v.startup_name,
                       'reason', concat_ws(' · ', v_reason, v_note)));
  return jsonb_build_object('outcome', 'ok', 'notices',
    public.notify_and_describe(v_req.sender_id, case when v_req.type = 'investor_intro' then 'investors' else 'mentoring' end, 'info', v_title, v_words, v_href));
end;
$$;


-- ---------------------------------------------------------------------------
-- 7. Meeting link added or changed later ("Link missing", PRD §3). Only before the meeting starts.
--    Startup and mentor are told that a link is there, never the link itself. An investor has no portal:
--    AmpliNxt sends them the link (the pop-up says so).
-- ---------------------------------------------------------------------------
create function public.admin_set_session_link(p_id uuid, p_link text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_link    text := btrim(coalesce(p_link, ''));
  v         public.admin_request_rows%rowtype;
  v_old     text;
  v_at      timestamptz;
  v_id      uuid;
  v_notices jsonb := '[]'::jsonb;
  v_body    text;
begin
  perform public.require_super_admin();
  if v_link !~ '^https://' or char_length(v_link) > 500 then raise exception 'invalid_link'; end if;
  select * into v from public.admin_request_rows x where x.id = p_id;
  if v.id is null then return jsonb_build_object('outcome', 'not_found'); end if;
  if v.status <> 'accepted' then return jsonb_build_object('outcome', 'not_scheduled'); end if;

  if v.type = 'investor_intro' then
    select n.id, n.meeting_link, n.meeting_at into v_id, v_old, v_at from public.investor_intros n
    where n.request_id = v.id and n.status = 'scheduled' and n.meeting_at > now() for update;
  else
    select s.id, s.meeting_link, s.starts_at into v_id, v_old, v_at from public.sessions s
    where (s.source_request_id = v.id or s.id = v.session_id) and s.status = 'scheduled' and s.starts_at > now() for update;
  end if;
  if v_id is null then return jsonb_build_object('outcome', 'not_scheduled'); end if;
  if v_old = v_link then return jsonb_build_object('outcome', 'ok', 'notices', v_notices); end if;   -- nothing changed

  v_body := 'The meeting on ' || public.ist_text(v_at) || ' has a ' || case when v_old is null then '' else 'new ' end
         || 'meeting link. Join opens 15 minutes before the start.';
  if v.type = 'investor_intro' then
    update public.investor_intros n set meeting_link = v_link where n.id = v_id;
    v_notices := v_notices || public.notify_and_describe(v.startup_owner, 'investors', 'link', 'Meeting link for ' || v.investor_name, v_body, '/startup/investor-connect');
  else
    update public.sessions s set meeting_link = v_link where s.id = v_id;
    v_notices := v_notices
      || public.notify_and_describe(v.startup_owner, 'mentoring', 'link', 'Meeting link for your session with ' || v.mentor_name, v_body, '/startup/sessions#upcoming')
      || public.notify_and_describe(v.mentor_profile, 'mentoring', 'link', 'Meeting link for your session with ' || v.startup_name, v_body, '/mentor/sessions');
  end if;
  perform public.write_audit(case when v_old is null then 'meeting_link.added' else 'meeting_link.changed' end,
    case when v.type = 'investor_intro' then 'investor_intros' else 'sessions' end, v_id::text,
    jsonb_build_object('summary', coalesce(v.mentor_name, v.investor_name) || ' → ' || v.startup_name || ' · ' || public.ist_text(v_at)));
  return jsonb_build_object('outcome', 'ok', 'notices', v_notices);
end;
$$;


-- ---------------------------------------------------------------------------
-- 8. Monitoring (SA-16, SA-06). A session counts as held when it was not cancelled and its end has
--    passed: nothing marks sessions "completed" by itself, and both portals use the same rule.
-- ---------------------------------------------------------------------------
create function public.session_held(p_session public.sessions)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_session.status = 'completed'
      or (p_session.status = 'scheduled' and p_session.starts_at + make_interval(mins => p_session.duration_minutes) < now())
$$;

create function public.admin_monitoring_mentors(p_q text, p_page integer, p_size integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_size integer := least(greatest(p_size, 1), 100);
  v_q    text := lower(btrim(coalesce(p_q, '')));
begin
  perform public.require_super_admin();
  return (
    with hits as (
      select m.id, p.full_name, m.capacity from public.mentors m join public.profiles p on p.id = m.profile_id
      where m.status = 'active' and strpos(lower(p.full_name), v_q) > 0
    )
    select jsonb_build_object(
      'total', (select count(*) from hits),
      'rows', coalesce((
        select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.full_name, 'capacity', x.capacity,
                 'startups', public.mentor_open_startups(x.id),
                 'sessions', (select count(*) from public.sessions s join public.mentor_assignments a on a.id = s.assignment_id
                              where a.mentor_id = x.id and public.session_held(s))) order by x.full_name, x.id)
        from (select f.* from hits f order by f.full_name, f.id limit v_size offset (greatest(p_page, 1) - 1) * v_size) x), '[]'::jsonb))
  );
end;
$$;

-- One mentor: every startup ever assigned (open ones first) and both sides' ratings. No email or phone.
create function public.admin_mentor_monitoring(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_super_admin();
  return (
    select jsonb_build_object('id', m.id, 'name', p.full_name, 'title', m.designation, 'capacity', m.capacity,
      'assignments', coalesce((
        select jsonb_agg(jsonb_build_object('id', a.id, 'startup_id', st.id, 'startup', st.name, 'close_reason', a.close_reason,
                 'state', case when a.status <> 'ended' then 'active' when a.closure = 'early' then 'closed_early' else 'completed' end,
                 'sessions', (select count(*) from public.sessions s where s.assignment_id = a.id and public.session_held(s)))
               order by a.status = 'ended', a.assigned_at desc)
        from public.mentor_assignments a join public.startups st on st.id = a.startup_id where a.mentor_id = m.id), '[]'::jsonb),
      'mentor_ratings', coalesce((select jsonb_agg(r.rating order by r.created_at) from public.session_ratings r
        where r.rater_role = 'mentor' and public.session_mentor_id(r.session_id) = m.id), '[]'::jsonb),
      'startup_ratings', coalesce((select jsonb_agg(r.rating order by r.created_at) from public.session_ratings r
        where r.rater_role = 'startup' and public.session_mentor_id(r.session_id) = m.id), '[]'::jsonb))
    from public.mentors m join public.profiles p on p.id = m.profile_id where m.id = p_id
  );
end;
$$;

-- One row per session with at least one rating, newest first. p_rating matches either side.
create function public.admin_session_feedback(p_mentor uuid, p_startup uuid, p_rating integer, p_page integer, p_size integer)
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
  return (
    with rated as (
      select s.id, s.topic, s.starts_at, st.id as startup_id, st.name as startup, m.id as mentor_id, p.full_name as mentor,
             rm.rating as mentor_rating, rm.comment as mentor_comment, rs.rating as startup_rating, rs.comment as startup_comment
      from public.sessions s
      join public.mentor_assignments a on a.id = s.assignment_id
      join public.startups st on st.id = a.startup_id
      join public.mentors m on m.id = a.mentor_id
      join public.profiles p on p.id = m.profile_id
      left join public.session_ratings rm on rm.session_id = s.id and rm.rater_role = 'mentor'
      left join public.session_ratings rs on rs.session_id = s.id and rs.rater_role = 'startup'
      where rm.id is not null or rs.id is not null
    ), hits as (
      select r.* from rated r
      where (p_mentor is null or r.mentor_id = p_mentor) and (p_startup is null or r.startup_id = p_startup)
        and (p_rating is null or r.mentor_rating = p_rating or r.startup_rating = p_rating)
    )
    select jsonb_build_object(
      'total', (select count(*) from hits),
      'rows', coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_at desc, x.id)
                        from (select f.* from hits f order by f.starts_at desc, f.id limit v_size offset (greatest(p_page, 1) - 1) * v_size) x), '[]'::jsonb),
      'mentors', coalesce((select jsonb_agg(jsonb_build_object('id', x.mentor_id, 'name', x.mentor) order by x.mentor)
                           from (select distinct r.mentor_id, r.mentor from rated r) x), '[]'::jsonb),
      'startups', coalesce((select jsonb_agg(jsonb_build_object('id', x.startup_id, 'name', x.startup) order by x.startup)
                            from (select distinct r.startup_id, r.startup from rated r) x), '[]'::jsonb))
  );
end;
$$;


-- ---------------------------------------------------------------------------
-- 9. Investor Connect (SA-17).
-- ---------------------------------------------------------------------------
-- Startups an investor may be shown: switched on by the startup itself, and still in the program.
create function public.startup_is_opted_in(p_startup_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.investor_prefs ip
    join public.startups st on st.id = ip.startup_id
    join public.profiles p on p.id = st.owner_id
    where ip.startup_id = p_startup_id and ip.visible and st.access_state = 'ONBOARDED' and p.status = 'active')
$$;

create function public.admin_investor_connect()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_super_admin();
  return jsonb_build_object(
    'pending_intros', (select count(*) from public.requests r where r.type = 'investor_intro' and r.status = 'pending'),
    'investors', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'name', p.full_name, 'firm', i.firm, 'email', p.email) order by i.created_at desc, p.full_name)
      from public.investors i join public.profiles p on p.id = i.profile_id
      where i.status <> 'blocked' and p.status = 'active'), '[]'::jsonb),
    'opt_ins', coalesce((
      select jsonb_agg(jsonb_build_object('id', st.id, 'name', st.name, 'category', st.category,
               'opted_in_at', coalesce(ip.opted_in_at, ip.updated_at),
               'shared', (select coalesce(jsonb_agg(jsonb_build_object('investor_id', i.id, 'firm', i.firm) order by x.shared_at), '[]'::jsonb)
                          from public.investor_startup_shares x join public.investors i on i.id = x.investor_id where x.startup_id = st.id))
             order by coalesce(ip.opted_in_at, ip.updated_at) desc, st.name)
      from public.investor_prefs ip join public.startups st on st.id = ip.startup_id
      where public.startup_is_opted_in(st.id)), '[]'::jsonb)
  );
end;
$$;

-- Saves the person and the firm. The server made the login account (without a password) just before.
create function public.admin_add_investor(p_user_id uuid, p_full_name text, p_firm text, p_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.require_super_admin();
  insert into public.profiles (id, role, full_name, email) values (p_user_id, 'investor', btrim(p_full_name), lower(btrim(p_email)));
  insert into public.investors (profile_id, firm, added_by) values (p_user_id, btrim(p_firm), (select auth.uid())) returning id into v_id;
  perform public.write_audit('investor.added', 'investors', v_id::text, jsonb_build_object('summary', btrim(p_full_name) || ' · ' || btrim(p_firm)));
  return v_id;
end;
$$;

-- Records the shares (one audit row each) and returns what may be emailed to the investor: only the
-- parts each startup ticked, never a contact detail. A profile shared before is returned again, so
-- "share" can also be used to send it once more.
create function public.admin_share_startup_profiles(p_investor_id uuid, p_startup_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person   record;
  v_startup  uuid;
  v_name     text;
  v_profiles jsonb := '[]'::jsonb;
begin
  perform public.require_super_admin();
  if cardinality(coalesce(p_startup_ids, '{}')) not between 1 and 200 then raise exception 'invalid_startups'; end if;
  select i.id, i.firm, p.full_name, p.email into v_person from public.investors i join public.profiles p on p.id = i.profile_id
  where i.id = p_investor_id and i.status <> 'blocked' and p.status = 'active';
  if v_person.id is null then raise exception 'investor_not_found'; end if;

  -- Always in the same order, so two people sharing at once wait for each other and never block for good.
  for v_startup in select distinct x.id from unnest(p_startup_ids) as x(id) order by x.id loop
    -- Lock the choices, so a startup that is opting out right now is never shared.
    perform 1 from public.investor_prefs ip where ip.startup_id = v_startup for update;
    if not public.startup_is_opted_in(v_startup) then raise exception 'not_opted_in'; end if;
    insert into public.investor_startup_shares (investor_id, startup_id, shared_by)
    values (v_person.id, v_startup, (select auth.uid())) on conflict (investor_id, startup_id) do nothing;
    select st.name into v_name from public.startups st where st.id = v_startup;
    perform public.write_audit('investor.profile_shared', 'startups', v_startup::text,
      jsonb_build_object('summary', v_name || ' → ' || v_person.full_name || ' (' || v_person.firm || ')'));
    v_profiles := v_profiles || (
      select jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
        'name', st.name, 'category', st.category,
        'stage', case when ip.share_profile then st.stage end,
        'city', case when ip.share_profile then st.hq_city end,
        'problem', case when ip.share_profile then st.problem end,
        'solution', case when ip.share_profile then st.solution end,
        'customer', case when ip.share_profile then st.customer end,
        'team', case when ip.share_profile then (select string_agg(t.name || ', ' || t.role, '; ' order by t.position)
                                                 from public.startup_team t where t.startup_id = st.id and t.kind = 'founder') end,
        'traction', case when ip.share_traction then st.traction end,
        'valuation_inr', case when ip.share_valuation then st.valuation_inr end,
        'deck', case when ip.share_deck and exists (select 1 from public.startup_documents d where d.startup_id = st.id and d.doc_type = 'pitch' and d.storage_path is not null) then true end)))
      from public.startups st join public.investor_prefs ip on ip.startup_id = st.id where st.id = v_startup);
  end loop;
  return jsonb_build_object('email', v_person.email, 'name', v_person.full_name, 'profiles', v_profiles);
end;
$$;


-- ---------------------------------------------------------------------------
-- 10. Who may call. Helpers: nobody from outside. admin_*: signed-in people (each checks the role first).
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'ist_text(timestamptz)', 'notify_and_describe(uuid, text, text, text, text, text)', 'mentor_open_startups(uuid)',
    'session_held(public.sessions)', 'startup_is_opted_in(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'admin_list_requests(text, text, integer, uuid, uuid, uuid, text, integer, integer)', 'admin_get_request(uuid)',
    'admin_accept_request(uuid, timestamptz, integer, text)', 'admin_reject_request(uuid, text, text)', 'admin_set_session_link(uuid, text)',
    'admin_monitoring_mentors(text, integer, integer)', 'admin_mentor_monitoring(uuid)',
    'admin_session_feedback(uuid, uuid, integer, integer, integer)',
    'admin_investor_connect()', 'admin_add_investor(uuid, text, text, text)', 'admin_share_startup_profiles(uuid, uuid[])'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
