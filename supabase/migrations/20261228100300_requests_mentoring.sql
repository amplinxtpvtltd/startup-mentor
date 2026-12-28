-- ============================================================================
-- 20261228100300_requests_mentoring.sql
--
-- The requests engine and mentoring (System Design section 5 "Mentoring and connections",
-- Startup PRD S-13 to S-15, Mentor PRD M-15 to M-29). It creates:
--   requests            one table for every kind of request (session, offer, approval ...)
--   mentor_assignments  mentor <-> startup links
--   sessions            mentoring sessions (date, time and link set by AmpliNxt)
--   session_notes       the mentor's notes, shared with the startup
--   session_ratings     both sides' ratings, visible to AmpliNxt only
--   views               startups_for_mentors (contact-free), startup_sessions (Join link window)
--   functions           everything a startup or mentor sends: session requests, offers,
--                       reschedule / cancel asks, mentor onboarding submit, mentor profile edits,
--                       association asks, notes, ratings, withdrawals.
--
-- Depends on: foundation, 20261228100100_startup_registration.sql, 20261228100200_mentors.sql.
--
-- Connection rule (Startup PRD section 3.1, Mentor PRD section 3.1): startups and mentors never
-- arrange anything directly. Every ask is a `requests` row; AmpliNxt decides it with the
-- `admin_*` functions of the Superadmin app (later migration). Those functions accept /
-- reject in ONE transaction, check mentor capacity with a row lock, create assignments and
-- sessions, notify, and write the audit row. Nothing in this file decides a request.
--
-- Rules: RLS on every table, revoke-then-grant, security definer + search_path = '',
-- the browser never writes tables directly. Errors are short codes the app translates.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. requests: one table for all kinds (System Design section 5).
--      session            startup -> AmpliNxt: "a session with this mentor"         (Startup PRD S-14)
--      reschedule_cancel  mentor  -> AmpliNxt: move or cancel a session              (Mentor PRD M-19)
--      offer_to_mentor    mentor  -> AmpliNxt: "I can mentor this startup"           (Mentor PRD M-28)
--      mentor_onboarding  mentor  -> AmpliNxt: onboarding submitted for approval     (Mentor PRD M-14)
--      profile_change     startup or mentor -> AmpliNxt: a key profile field change  (S-17 / M-26)
--      association        mentor  -> AmpliNxt: renew, extend or close the term       (Mentor PRD M-24)
--      investor_intro     investor -> AmpliNxt: meet this startup                    (Startup PRD S-16)
--    `payload` holds the kind-specific details (agenda, focus, note, old/new values).
--    investor_id gets its foreign key in the boot camp / investors migration.
-- ---------------------------------------------------------------------------
create table public.requests (
  id           uuid primary key default gen_random_uuid(),
  type         text not null check (type in (
                 'session', 'reschedule_cancel', 'offer_to_mentor', 'mentor_onboarding',
                 'profile_change', 'association', 'investor_intro')),
  sender_id    uuid not null references public.profiles (id) on delete cascade,
  sender_role  public.app_role not null,
  startup_id   uuid references public.startups (id) on delete cascade,
  mentor_id    uuid references public.mentors (id) on delete cascade,
  investor_id  uuid,                                  -- FK added with the investors table
  session_id   uuid,                                  -- FK added below, after `sessions` exists
  status       text not null default 'pending' check (status in (
                 'pending', 'accepted', 'rejected', 'withdrawn', 'assigned',
                 'not_this_time', 'changes_requested', 'not_approved')),
  payload      jsonb not null default '{}'::jsonb
                 check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 20000),
  reason       text check (reason is null or char_length(reason) <= 500),   -- AmpliNxt's reason, shown to the sender
  note         text check (note is null or char_length(note) <= 1000),      -- AmpliNxt's extra note
  decided_by   uuid references public.profiles (id),
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  -- Each kind must point at what it is about.
  check (type <> 'session'           or (startup_id is not null and mentor_id is not null)),
  check (type <> 'reschedule_cancel' or (session_id is not null and mentor_id is not null)),
  check (type <> 'offer_to_mentor'   or (startup_id is not null and mentor_id is not null)),
  check (type <> 'mentor_onboarding' or mentor_id is not null),
  check (type <> 'association'       or mentor_id is not null),
  check (type <> 'investor_intro'    or (investor_id is not null and startup_id is not null)),
  check (type <> 'profile_change'    or ((startup_id is null) <> (mentor_id is null) and payload ? 'key')),
  -- A decided request records when; pending and withdrawn ones are not decisions.
  check (status in ('pending', 'withdrawn') or decided_at is not null)
);

create index requests_inbox_idx on public.requests (type, status, created_at desc);
create index requests_sender_idx on public.requests (sender_id, created_at desc);
create index requests_startup_idx on public.requests (startup_id) where startup_id is not null;
create index requests_mentor_idx on public.requests (mentor_id) where mentor_id is not null;

-- At most one OPEN request of a kind for the same thing (no duplicates, no double clicks).
create unique index requests_one_pending_session on public.requests (startup_id, mentor_id)
  where type = 'session' and status = 'pending';
create unique index requests_one_pending_change on public.requests (session_id)
  where type = 'reschedule_cancel' and status = 'pending';
create unique index requests_one_pending_offer on public.requests (mentor_id, startup_id)
  where type = 'offer_to_mentor' and status = 'pending';
create unique index requests_one_pending_onboarding on public.requests (mentor_id)
  where type = 'mentor_onboarding' and status = 'pending';
create unique index requests_one_pending_profile_field on public.requests (coalesce(startup_id, mentor_id), (payload ->> 'key'))
  where type = 'profile_change' and status = 'pending';
create unique index requests_one_pending_association on public.requests (mentor_id)
  where type = 'association' and status = 'pending';
create unique index requests_one_pending_intro on public.requests (investor_id, startup_id)
  where type = 'investor_intro' and status = 'pending';

create trigger requests_set_updated_at
  before update on public.requests
  for each row execute function public.set_updated_at();

alter table public.requests enable row level security;
revoke all on table public.requests from anon, authenticated;
grant select on table public.requests to authenticated;

-- The sender reads their own requests (status and AmpliNxt's reason). A startup therefore
-- never sees a mentor's offer about it, as the connection rule requires.
create policy requests_select_own on public.requests
  for select to authenticated
  using (sender_id = (select auth.uid()));

-- Super Admin reads every request. Reviewers read the kinds they work on (Superadmin PRD 4.2:
-- applications -> profile changes; users -> mentor approvals and associations).
-- Reviewer access to the main Requests inbox is still open (PRD open question 4).
create policy requests_select_admin on public.requests
  for select to authenticated
  using (
    (select public.is_super_admin())
    or ((select public.can_review()) and type in ('profile_change', 'mentor_onboarding', 'association'))
  );


-- ---------------------------------------------------------------------------
-- 2. mentor_assignments: a mentor linked to a startup. Created ONLY by the admin decision
--    functions (first accepted session or accepted offer), after a capacity check under a
--    row lock (System Design section 5: two admins cannot over-fill a mentor).
--    Status words follow the mentor app: new -> active -> ended (completed or closed early).
-- ---------------------------------------------------------------------------
create table public.mentor_assignments (
  id                 uuid primary key default gen_random_uuid(),
  mentor_id          uuid not null references public.mentors (id) on delete cascade,
  startup_id         uuid not null references public.startups (id) on delete cascade,
  status             text not null default 'new' check (status in ('new', 'active', 'ended')),
  closure            text check (closure is null or closure in ('completed', 'early')),
  close_reason       text check (close_reason is null or char_length(close_reason) <= 500),
  goal               text check (goal is null or char_length(goal) <= 200),        -- one-line mentoring goal
  detail             text check (detail is null or char_length(detail) <= 1000),   -- the startup's longer note
  focus              text[] not null default '{}' check (cardinality(focus) <= 10),
  source_request_id  uuid references public.requests (id),
  assigned_by        uuid references public.profiles (id),
  assigned_at        timestamptz not null default now(),
  ended_at           timestamptz,
  updated_at         timestamptz not null default now(),
  -- An ended assignment says how and when it ended; an open one does not.
  check ((status = 'ended') = (closure is not null) and (status = 'ended') = (ended_at is not null)),
  check (closure is distinct from 'early' or close_reason is not null)
);

-- One open link per mentor and startup.
create unique index mentor_assignments_one_open on public.mentor_assignments (mentor_id, startup_id)
  where status <> 'ended';
create index mentor_assignments_startup_idx on public.mentor_assignments (startup_id);

create trigger mentor_assignments_set_updated_at
  before update on public.mentor_assignments
  for each row execute function public.set_updated_at();

alter table public.mentor_assignments enable row level security;
revoke all on table public.mentor_assignments from anon, authenticated;
grant select on table public.mentor_assignments to authenticated;

create policy mentor_assignments_select_mentor on public.mentor_assignments
  for select to authenticated
  using (mentor_id = (select public.my_mentor_id()));

create policy mentor_assignments_select_startup on public.mentor_assignments
  for select to authenticated
  using (startup_id = (select public.my_startup_id()));

create policy mentor_assignments_select_admin on public.mentor_assignments
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 3. sessions: one mentoring session. AmpliNxt sets the date, time (stored in UTC, shown in IST)
--    and the optional meeting link. "Link missing" is shown when the link is still NULL.
--    The mentor reads the table directly (own assignments). The startup reads the view
--    startup_sessions, which hides the link until 15 minutes before the start.
-- ---------------------------------------------------------------------------
create table public.sessions (
  id                 uuid primary key default gen_random_uuid(),
  assignment_id      uuid not null references public.mentor_assignments (id) on delete cascade,
  topic              text not null check (char_length(topic) between 2 and 400),
  starts_at          timestamptz not null,
  duration_minutes   smallint not null check (duration_minutes between 15 and 180),
  meeting_link       text check (meeting_link is null or (meeting_link ~ '^https://' and char_length(meeting_link) <= 500)),
  status             text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  cancel_reason      text check (cancel_reason is null or char_length(cancel_reason) <= 500),
  cancelled_at       timestamptz,
  source_request_id  uuid references public.requests (id),
  created_by         uuid references public.profiles (id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check ((status = 'cancelled') = (cancelled_at is not null))
);

create index sessions_assignment_idx on public.sessions (assignment_id, starts_at);
create index sessions_starts_idx on public.sessions (starts_at) where status = 'scheduled';   -- reminders job

create trigger sessions_set_updated_at
  before update on public.sessions
  for each row execute function public.set_updated_at();

-- Now that sessions exist, a reschedule / cancel request can point at one.
alter table public.requests
  add constraint requests_session_fk foreign key (session_id) references public.sessions (id) on delete cascade;

alter table public.sessions enable row level security;
revoke all on table public.sessions from anon, authenticated;
grant select on table public.sessions to authenticated;

create policy sessions_select_mentor on public.sessions
  for select to authenticated
  using (assignment_id in (
    select a.id from public.mentor_assignments a where a.mentor_id = (select public.my_mentor_id())
  ));

create policy sessions_select_admin on public.sessions
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 4. Helpers for policies and functions: who owns a session.
--    security definer so a policy can look through sessions -> assignments even when the
--    caller cannot read those tables (e.g. a startup has no right on `sessions`).
-- ---------------------------------------------------------------------------
create function public.session_startup_id(p_session_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.startup_id
  from public.sessions s
  join public.mentor_assignments a on a.id = s.assignment_id
  where s.id = p_session_id
$$;

create function public.session_mentor_id(p_session_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.mentor_id
  from public.sessions s
  join public.mentor_assignments a on a.id = s.assignment_id
  where s.id = p_session_id
$$;

revoke all on function public.session_startup_id(uuid) from public, anon;
revoke all on function public.session_mentor_id(uuid)  from public, anon;
grant execute on function public.session_startup_id(uuid) to authenticated;
grant execute on function public.session_mentor_id(uuid)  to authenticated;


-- ---------------------------------------------------------------------------
-- 5. session_notes: the mentor's notes for one session (Mentor PRD M-20), shared with the
--    startup (Startup PRD S-15 "past sessions with notes").
--    Stored as limited HTML. The database refuses any tag other than
--    <p> <strong> <em> <ul> <ol> <li> <br>, and any tag with attributes, so script or
--    event-handler markup can never be saved. Screens still sanitize before showing.
-- ---------------------------------------------------------------------------
create table public.session_notes (
  session_id  uuid primary key references public.sessions (id) on delete cascade,
  mentor_id   uuid not null references public.mentors (id) on delete cascade,
  notes_html  text not null check (
                char_length(notes_html) between 1 and 12000
                and notes_html !~* '<(?!/?(p|strong|em|ul|ol|li|br)\s*/?>)'
              ),
  saved_at    timestamptz not null default now()
);

alter table public.session_notes enable row level security;
revoke all on table public.session_notes from anon, authenticated;
grant select on table public.session_notes to authenticated;

create policy session_notes_select_mentor on public.session_notes
  for select to authenticated
  using (mentor_id = (select public.my_mentor_id()));

create policy session_notes_select_startup on public.session_notes
  for select to authenticated
  using ((select public.my_startup_id()) is not null
         and public.session_startup_id(session_id) = (select public.my_startup_id()));

create policy session_notes_select_admin on public.session_notes
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 6. session_ratings: each side rates a held session (1 to 5, optional comment).
--    Both ratings are visible to AmpliNxt only (decided 8 Dec 2026): the other side never
--    reads them. The rater reads their own rating back (to show "you rated 4").
-- ---------------------------------------------------------------------------
create table public.session_ratings (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.sessions (id) on delete cascade,
  rater_role  text not null check (rater_role in ('mentor', 'startup')),
  rater_id    uuid not null references public.profiles (id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  comment     text not null default '' check (char_length(comment) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (session_id, rater_role)
);

create trigger session_ratings_set_updated_at
  before update on public.session_ratings
  for each row execute function public.set_updated_at();

alter table public.session_ratings enable row level security;
revoke all on table public.session_ratings from anon, authenticated;
grant select on table public.session_ratings to authenticated;

create policy session_ratings_select_own on public.session_ratings
  for select to authenticated
  using (rater_id = (select auth.uid()));

-- Ratings are Super Admin only (System Design section 6; Viewer sees reports, not rows).
create policy session_ratings_select_super_admin on public.session_ratings
  for select to authenticated
  using ((select public.is_super_admin()));


-- ---------------------------------------------------------------------------
-- 7. startup_sessions: the signed-in startup's mentoring sessions (Startup PRD S-15).
--    The meeting link is returned only from 15 minutes before the start until the end.
--    Owner-rights view limited to the caller's own startup; security_barrier on.
-- ---------------------------------------------------------------------------
create view public.startup_sessions
with (security_barrier = true)
as
select
  s.id,
  a.mentor_id,
  s.topic,
  s.starts_at,
  s.duration_minutes,
  s.status,
  s.cancel_reason,
  case
    when s.status = 'scheduled'
     and now() >= s.starts_at - interval '15 minutes'
     and now() <= s.starts_at + make_interval(mins => s.duration_minutes)
    then s.meeting_link
  end as meeting_link
from public.sessions s
join public.mentor_assignments a on a.id = s.assignment_id
where a.startup_id = (select public.my_startup_id());

revoke all on table public.startup_sessions from anon, authenticated;
grant select on table public.startup_sessions to authenticated;


-- ---------------------------------------------------------------------------
-- 8. startups_for_mentors: what a mentor may see about startups, with NO contact details
--    (System Design section 6). Two kinds of rows:
--      - the "Find startups" directory (Mentor PRD M-28): onboarded startups that agreed to share
--        their profile with mentors, for ACTIVE mentors only;
--      - startups assigned to this mentor (also after the association ended, read-only pages).
--    Founders appear as name + role only. The pitch deck is opened through a short-lived signed
--    link from the server, never by path here.
-- ---------------------------------------------------------------------------
create view public.startups_for_mentors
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
  st.traction,
  st.submitted_at as added_at,
  (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'role', t.role) order by t.position), '[]'::jsonb)
     from public.startup_team t
    where t.startup_id = st.id and t.kind = 'founder') as founders,
  exists (
    select 1 from public.mentor_assignments a
    where a.startup_id = st.id and a.mentor_id = (select public.my_mentor_id())
  ) as assigned
from public.startups st
where (select public.my_mentor_id()) is not null
  and (
    -- Directory: active mentors see onboarded startups that consented to share.
    ((select public.my_mentor_status()) = 'active' and st.access_state = 'ONBOARDED' and st.consent_share)
    -- Assigned: any assignment of this mentor, open or ended.
    or exists (
      select 1 from public.mentor_assignments a
      where a.startup_id = st.id and a.mentor_id = (select public.my_mentor_id())
    )
  );

revoke all on table public.startups_for_mentors from anon, authenticated;
grant select on table public.startups_for_mentors to authenticated;


-- ===========================================================================
-- FUNCTIONS THE STARTUP CALLS
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 9. request_mentor_session(mentor, agenda): a startup asks AmpliNxt for a session with a
--    mentor (Startup PRD S-14). Only ONBOARDED startups; only active mentors; agenda 20 to 400
--    characters; one open request per mentor; at most 10 open session requests at once.
-- ---------------------------------------------------------------------------
create function public.request_mentor_session(p_mentor_id uuid, p_agenda text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_startup_id uuid := public.my_startup_id();
  v_id         uuid;
  v_agenda     text := trim(coalesce(p_agenda, ''));
begin
  if v_startup_id is null or public.my_startup_state() <> 'ONBOARDED' then
    raise exception 'not_onboarded';
  end if;
  if char_length(v_agenda) not between 20 and 400 then
    raise exception 'invalid_agenda';
  end if;
  if not exists (select 1 from public.mentors m where m.id = p_mentor_id and m.status = 'active') then
    raise exception 'mentor_unavailable';
  end if;
  if (select count(*) from public.requests r
       where r.startup_id = v_startup_id and r.type = 'session' and r.status = 'pending') >= 10 then
    raise exception 'too_many_requests';
  end if;
  if exists (select 1 from public.requests r
              where r.startup_id = v_startup_id and r.mentor_id = p_mentor_id
                and r.type = 'session' and r.status = 'pending') then
    raise exception 'already_requested';
  end if;

  insert into public.requests (type, sender_id, sender_role, startup_id, mentor_id, payload)
  values ('session', (select auth.uid()), 'startup', v_startup_id, p_mentor_id,
          jsonb_build_object('agenda', v_agenda))
  returning id into v_id;

  perform public.write_audit('request.created', 'requests', v_id::text, jsonb_build_object('type', 'session'));
  return v_id;
end;
$$;

revoke all on function public.request_mentor_session(uuid, text) from public, anon;
grant execute on function public.request_mentor_session(uuid, text) to authenticated;


-- ===========================================================================
-- FUNCTIONS EITHER SIDE CALLS
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 10. withdraw_my_request(request): the sender takes back their own request while it is still
--     pending (session request, offer, reschedule / cancel ask, association ask).
--     Locks the row so it cannot be withdrawn and decided at the same moment.
-- ---------------------------------------------------------------------------
create function public.withdraw_my_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.requests%rowtype;
begin
  select * into v_req
  from public.requests r
  where r.id = p_request_id and r.sender_id = (select auth.uid())
  for update;

  if v_req.id is null then
    raise exception 'not_found';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'not_pending';            -- already decided: too late to withdraw
  end if;
  if v_req.type = 'mentor_onboarding' then
    raise exception 'not_withdrawable';       -- onboarding stays with AmpliNxt once submitted
  end if;

  update public.requests r set status = 'withdrawn' where r.id = p_request_id;
  perform public.write_audit('request.withdrawn', 'requests', p_request_id::text, jsonb_build_object('type', v_req.type));
end;
$$;

revoke all on function public.withdraw_my_request(uuid) from public, anon;
grant execute on function public.withdraw_my_request(uuid) to authenticated;


-- ---------------------------------------------------------------------------
-- 11. rate_session(session, rating, comment): the startup or the mentor rates a session that
--     has ended (Startup PRD S-15, Mentor PRD M-23). One rating per side, which can be updated.
--     Only the two parties of the session; never a cancelled session; never before it ended.
-- ---------------------------------------------------------------------------
create function public.rate_session(p_session_id uuid, p_rating smallint, p_comment text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role    public.app_role := public.auth_role();
  v_session public.sessions%rowtype;
  v_side    text;
begin
  select * into v_session from public.sessions s where s.id = p_session_id;
  if v_session.id is null then
    raise exception 'not_found';
  end if;

  -- The caller must be the startup or the mentor of this session.
  if v_role = 'startup' and public.session_startup_id(p_session_id) = public.my_startup_id() then
    v_side := 'startup';
  elsif v_role = 'mentor' and public.session_mentor_id(p_session_id) = public.my_mentor_id() then
    v_side := 'mentor';
  else
    raise exception 'not_found';
  end if;

  if v_session.status = 'cancelled'
     or now() < v_session.starts_at + make_interval(mins => v_session.duration_minutes) then
    raise exception 'not_rateable';
  end if;

  insert into public.session_ratings (session_id, rater_role, rater_id, rating, comment)
  values (p_session_id, v_side, (select auth.uid()), p_rating, trim(coalesce(p_comment, '')))
  on conflict (session_id, rater_role) do update
    set rating = excluded.rating, comment = excluded.comment, rater_id = excluded.rater_id;

  perform public.write_audit('session.rated', 'sessions', p_session_id::text, jsonb_build_object('side', v_side));
end;
$$;

revoke all on function public.rate_session(uuid, smallint, text) from public, anon;
grant execute on function public.rate_session(uuid, smallint, text) to authenticated;


-- ===========================================================================
-- FUNCTIONS THE MENTOR CALLS
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 12. submit_mentor_onboarding(): sends the onboarding to AmpliNxt (Mentor PRD M-14).
--     In ONE transaction: checks every step, copies the drafts into the live profile columns
--     (their checks re-validate the values), requires both signed documents and the signing
--     confirmation, opens a `mentor_onboarding` request and moves the mentor to
--     PENDING_APPROVAL. Also used to re-submit after AmpliNxt asked for changes.
-- ---------------------------------------------------------------------------
create function public.submit_mentor_onboarding()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_mentor public.mentors%rowtype;
  v_d      jsonb;
  v_name   text;
  v_req_id uuid;
begin
  if public.auth_role() is distinct from 'mentor' then
    raise exception 'not_a_mentor';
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
  if coalesce((v_d #>> '{step5,signed}')::boolean, false) is not true then
    raise exception 'not_signed';
  end if;
  -- Step 6 (file step7): both signed copies are uploaded and not rejected.
  if (select count(*) from public.mentor_documents d
       where d.mentor_id = v_mentor.id and d.status <> 'rejected') < 2 then
    raise exception 'missing_documents';
  end if;

  -- Step 1: the name lives on the profile row (shown everywhere).
  v_name := nullif(trim(v_d #>> '{step1,fullName}'), '');
  if v_name is not null then
    update public.profiles p set full_name = v_name where p.id = v_uid;
  end if;

  -- Copy the answers; status change to pending_approval triggers the "profile complete" check.
  update public.mentors m set
    city          = nullif(trim(v_d #>> '{step1,city}'), ''),
    state         = nullif(trim(v_d #>> '{step1,state}'), ''),
    linkedin      = nullif(trim(v_d #>> '{step1,linkedin}'), ''),
    designation   = nullif(trim(v_d #>> '{step2,designation}'), ''),
    organisation  = nullif(trim(v_d #>> '{step2,organisation}'), ''),
    experience    = nullif(trim(v_d #>> '{step2,experience}'), ''),
    bio           = nullif(trim(v_d #>> '{step2,bio}'), ''),
    domains       = coalesce(array(select jsonb_array_elements_text(coalesce(v_d #> '{step3,domains}', '[]'::jsonb))), '{}'),
    other_domains = coalesce(array(select jsonb_array_elements_text(coalesce(v_d #> '{step3,otherDomains}', '[]'::jsonb))), '{}'),
    skills        = coalesce(array(select jsonb_array_elements_text(coalesce(v_d #> '{step3,skills}', '[]'::jsonb))), '{}'),
    stages        = coalesce(array(select jsonb_array_elements_text(coalesce(v_d #> '{step3,stages}', '[]'::jsonb))), '{}'),
    status        = 'pending_approval',
    submitted_at  = now(),
    change_items  = '[]'::jsonb
  where m.id = v_mentor.id;

  insert into public.requests (type, sender_id, sender_role, mentor_id)
  values ('mentor_onboarding', v_uid, 'mentor', v_mentor.id)
  returning id into v_req_id;

  perform public.write_audit('mentor.onboarding_submitted', 'mentors', v_mentor.id::text,
                             jsonb_build_object('request_id', v_req_id));
end;
$$;

revoke all on function public.submit_mentor_onboarding() from public, anon;
grant execute on function public.submit_mentor_onboarding() to authenticated;


-- ---------------------------------------------------------------------------
-- 13. save_mentor_profile(profile): saves the mentor's profile edits (Mentor PRD M-26).
--     - Instant fields are saved straight away (their column checks re-validate them).
--     - Key fields need AmpliNxt's approval: the organisation, and the engagement model with its
--       note. For those, a `profile_change` request is created or replaced; startups keep seeing
--       the current value until AmpliNxt approves.
--     - Capacity cannot go below the number of startups the mentor has right now.
--     Returns the list of key fields sent for approval, e.g. ["organisation"].
--     `p_profile` uses the field names of src/lib/mentor/profile.ts (MentorProfile).
-- ---------------------------------------------------------------------------
create function public.save_mentor_profile(p_profile jsonb)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_mentor    public.mentors%rowtype;
  v_asked     text[] := '{}';
  v_open      integer;
  v_new_org   text;
  v_new_model text;
  v_new_note  text;
  v_name      text;
begin
  if public.auth_role() is distinct from 'mentor' then
    raise exception 'not_a_mentor';
  end if;
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then
    raise exception 'invalid_profile';
  end if;

  select * into v_mentor from public.mentors m where m.profile_id = v_uid for update;
  if v_mentor.id is null or v_mentor.status <> 'active' then
    raise exception 'not_editable';
  end if;

  -- Capacity may not drop below the startups the mentor is mentoring now.
  select count(*) into v_open
  from public.mentor_assignments a
  where a.mentor_id = v_mentor.id and a.status <> 'ended';
  if coalesce((p_profile ->> 'startups')::smallint, v_mentor.capacity) < v_open then
    raise exception 'capacity_below_current';
  end if;

  v_name := nullif(trim(p_profile ->> 'fullName'), '');
  if v_name is not null then
    update public.profiles p set full_name = v_name where p.id = v_uid;
  end if;

  -- Instant fields.
  update public.mentors m set
    city            = nullif(trim(p_profile ->> 'city'), ''),
    state           = nullif(trim(p_profile ->> 'state'), ''),
    linkedin        = nullif(trim(p_profile ->> 'linkedin'), ''),
    designation     = nullif(trim(p_profile ->> 'designation'), ''),
    experience      = nullif(trim(p_profile ->> 'experience'), ''),
    bio             = nullif(trim(p_profile ->> 'bio'), ''),
    domains         = coalesce(array(select jsonb_array_elements_text(coalesce(p_profile -> 'domains', '[]'::jsonb))), '{}'),
    skills          = coalesce(array(select jsonb_array_elements_text(coalesce(p_profile -> 'skills', '[]'::jsonb))), '{}'),
    stages          = coalesce(array(select jsonb_array_elements_text(coalesce(p_profile -> 'stages', '[]'::jsonb))), '{}'),
    hours_per_month = nullif(p_profile ->> 'hours', '')::smallint,
    capacity        = coalesce(nullif(p_profile ->> 'startups', '')::smallint, m.capacity),
    available_days  = coalesce(array(select jsonb_array_elements_text(coalesce(p_profile -> 'days', '[]'::jsonb))), '{}'),
    available_from  = nullif(p_profile ->> 'from', '')::time,
    available_to    = nullif(p_profile ->> 'to', '')::time
  where m.id = v_mentor.id;

  -- Key field 1: organisation.
  v_new_org := nullif(trim(p_profile ->> 'organisation'), '');
  if v_new_org is not null and v_new_org is distinct from v_mentor.organisation then
    if char_length(v_new_org) not between 2 and 120 then
      raise exception 'invalid_organisation';
    end if;
    -- Replace any open request for the same field, then open a fresh one.
    update public.requests r set status = 'withdrawn'
    where r.mentor_id = v_mentor.id and r.type = 'profile_change'
      and r.status = 'pending' and r.payload ->> 'key' = 'organisation';
    insert into public.requests (type, sender_id, sender_role, mentor_id, payload)
    values ('profile_change', v_uid, 'mentor', v_mentor.id,
            jsonb_build_object('key', 'organisation', 'from', v_mentor.organisation, 'to', v_new_org));
    v_asked := array_append(v_asked, 'organisation');
  end if;

  -- Key field 2: engagement model and its note (Paid / Equity need a note).
  v_new_model := coalesce(nullif(trim(p_profile ->> 'model'), ''), v_mentor.engagement_model);
  v_new_note  := nullif(trim(p_profile ->> 'note'), '');
  if v_new_model is distinct from v_mentor.engagement_model
     or v_new_note is distinct from v_mentor.engagement_note then
    if v_new_model not in ('pro-bono', 'paid', 'equity') then
      raise exception 'invalid_model';
    end if;
    if v_new_model <> 'pro-bono' and (v_new_note is null or char_length(v_new_note) > 300) then
      raise exception 'invalid_model_note';
    end if;
    update public.requests r set status = 'withdrawn'
    where r.mentor_id = v_mentor.id and r.type = 'profile_change'
      and r.status = 'pending' and r.payload ->> 'key' = 'model';
    insert into public.requests (type, sender_id, sender_role, mentor_id, payload)
    values ('profile_change', v_uid, 'mentor', v_mentor.id,
            jsonb_build_object('key', 'model',
                               'from', v_mentor.engagement_model, 'to', v_new_model,
                               'fromNote', v_mentor.engagement_note, 'toNote', v_new_note));
    v_asked := array_append(v_asked, 'model');
  end if;

  perform public.write_audit('mentor.profile_saved', 'mentors', v_mentor.id::text,
                             jsonb_build_object('sent_for_approval', to_jsonb(v_asked)));
  return v_asked;
end;
$$;

revoke all on function public.save_mentor_profile(jsonb) from public, anon;
grant execute on function public.save_mentor_profile(jsonb) to authenticated;


-- ---------------------------------------------------------------------------
-- 14. cancel_mentor_profile_change(key): the mentor cancels their own waiting key change
--     ('organisation' or 'model').
-- ---------------------------------------------------------------------------
create function public.cancel_mentor_profile_change(p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.requests r set status = 'withdrawn'
  where r.mentor_id = public.my_mentor_id()
    and r.type = 'profile_change'
    and r.status = 'pending'
    and r.payload ->> 'key' = p_key;

  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'not_found';
  end if;
  perform public.write_audit('mentor.profile_change_cancelled', 'mentors', public.my_mentor_id()::text,
                             jsonb_build_object('key', p_key));
end;
$$;

revoke all on function public.cancel_mentor_profile_change(text) from public, anon;
grant execute on function public.cancel_mentor_profile_change(text) to authenticated;


-- ---------------------------------------------------------------------------
-- 15. send_mentor_offer(startup, focus, note): "Offer to mentor" (Mentor PRD M-29).
--     Only active mentors with a free slot; only startups in the mentor directory; no second
--     open offer and no offer to a startup already assigned to this mentor.
--     AmpliNxt reviews it; the startup is never told directly.
-- ---------------------------------------------------------------------------
create function public.send_mentor_offer(p_startup_id uuid, p_focus text[], p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mentor public.mentors%rowtype;
  v_open   integer;
  v_id     uuid;
begin
  select * into v_mentor from public.mentors m
  where m.profile_id = (select auth.uid()) and public.auth_role() = 'mentor'
  for update;                                   -- serialise this mentor's offers (slot count)

  if v_mentor.id is null or v_mentor.status <> 'active' then
    raise exception 'not_active';
  end if;
  if cardinality(coalesce(p_focus, '{}')) not between 1 and 10 then
    raise exception 'invalid_focus';
  end if;
  if char_length(coalesce(p_note, '')) > 500 then
    raise exception 'invalid_note';
  end if;
  if not exists (select 1 from public.startups s
                  where s.id = p_startup_id and s.access_state = 'ONBOARDED' and s.consent_share) then
    raise exception 'startup_unavailable';
  end if;
  if exists (select 1 from public.mentor_assignments a
              where a.mentor_id = v_mentor.id and a.startup_id = p_startup_id and a.status <> 'ended') then
    raise exception 'already_assigned';
  end if;
  if exists (select 1 from public.requests r
              where r.mentor_id = v_mentor.id and r.startup_id = p_startup_id
                and r.type = 'offer_to_mentor' and r.status = 'pending') then
    raise exception 'already_offered';
  end if;

  -- A free slot: open assignments plus open offers must stay below capacity.
  select (select count(*) from public.mentor_assignments a where a.mentor_id = v_mentor.id and a.status <> 'ended')
       + (select count(*) from public.requests r where r.mentor_id = v_mentor.id and r.type = 'offer_to_mentor' and r.status = 'pending')
    into v_open;
  if v_open >= v_mentor.capacity then
    raise exception 'no_free_slot';
  end if;

  insert into public.requests (type, sender_id, sender_role, startup_id, mentor_id, payload)
  values ('offer_to_mentor', (select auth.uid()), 'mentor', p_startup_id, v_mentor.id,
          jsonb_build_object('focus', to_jsonb(p_focus), 'note', trim(coalesce(p_note, ''))))
  returning id into v_id;

  perform public.write_audit('request.created', 'requests', v_id::text, jsonb_build_object('type', 'offer_to_mentor'));
  return v_id;
end;
$$;

revoke all on function public.send_mentor_offer(uuid, text[], text) from public, anon;
grant execute on function public.send_mentor_offer(uuid, text[], text) to authenticated;


-- ---------------------------------------------------------------------------
-- 16. withdraw_mentor_offer(startup): the app withdraws by startup id (src/lib/mentor/offers.ts).
--     Finds this mentor's open offer to that startup and withdraws it.
-- ---------------------------------------------------------------------------
create function public.withdraw_mentor_offer(p_startup_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select r.id into v_id
  from public.requests r
  where r.mentor_id = public.my_mentor_id()
    and r.startup_id = p_startup_id
    and r.type = 'offer_to_mentor'
    and r.status = 'pending';

  if v_id is null then
    raise exception 'not_found';
  end if;
  perform public.withdraw_my_request(v_id);
end;
$$;

revoke all on function public.withdraw_mentor_offer(uuid) from public, anon;
grant execute on function public.withdraw_mentor_offer(uuid) to authenticated;


-- ---------------------------------------------------------------------------
-- 17. request_session_change(session, kind, reason, note): the mentor asks AmpliNxt to move or
--     cancel one session (Mentor PRD M-19). Only for the mentor's own scheduled session that has
--     not started. Reasons are the fixed lists of src/lib/mentor/sessionRequests.ts.
-- ---------------------------------------------------------------------------
create function public.request_session_change(p_session_id uuid, p_kind text, p_reason text, p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mentor_id uuid := public.my_mentor_id();
  v_session   public.sessions%rowtype;
  v_id        uuid;
begin
  if v_mentor_id is null or public.session_mentor_id(p_session_id) is distinct from v_mentor_id then
    raise exception 'not_found';
  end if;
  select * into v_session from public.sessions s where s.id = p_session_id;
  if v_session.status <> 'scheduled' or v_session.starts_at <= now() then
    raise exception 'not_changeable';
  end if;

  if not (
    (p_kind = 'reschedule' and p_reason in ('Clash with another commitment', 'Travelling', 'Unwell', 'Other'))
    or (p_kind = 'cancel' and p_reason in ('Not available any more', 'Conflict of interest', 'Topic is outside my expertise', 'Other'))
  ) then
    raise exception 'invalid_reason';
  end if;
  if char_length(coalesce(p_note, '')) > 300 or (p_reason = 'Other' and nullif(trim(p_note), '') is null) then
    raise exception 'invalid_note';
  end if;

  insert into public.requests (type, sender_id, sender_role, mentor_id, session_id, payload)
  values ('reschedule_cancel', (select auth.uid()), 'mentor', v_mentor_id, p_session_id,
          jsonb_build_object('kind', p_kind, 'reason', p_reason, 'note', trim(coalesce(p_note, ''))))
  returning id into v_id;

  perform public.write_audit('request.created', 'requests', v_id::text, jsonb_build_object('type', 'reschedule_cancel', 'kind', p_kind));
  return v_id;
end;
$$;

revoke all on function public.request_session_change(uuid, text, text, text) from public, anon;
grant execute on function public.request_session_change(uuid, text, text, text) to authenticated;


-- ---------------------------------------------------------------------------
-- 18. withdraw_session_change(session): the app withdraws by session id. Finds this mentor's
--     open reschedule / cancel request for the session and withdraws it.
-- ---------------------------------------------------------------------------
create function public.withdraw_session_change(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select r.id into v_id
  from public.requests r
  where r.session_id = p_session_id
    and r.type = 'reschedule_cancel'
    and r.status = 'pending'
    and r.sender_id = (select auth.uid());

  if v_id is null then
    raise exception 'not_found';
  end if;
  perform public.withdraw_my_request(v_id);
end;
$$;

revoke all on function public.withdraw_session_change(uuid) from public, anon;
grant execute on function public.withdraw_session_change(uuid) to authenticated;


-- ---------------------------------------------------------------------------
-- 19. save_session_notes(session, html): the mentor saves notes for a session that has started
--     (Mentor PRD M-20). The table check refuses disallowed HTML and over-long notes.
--     The startup gets a bell notification. Returns the save time.
-- ---------------------------------------------------------------------------
create function public.save_session_notes(p_session_id uuid, p_html text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mentor_id uuid := public.my_mentor_id();
  v_session   public.sessions%rowtype;
  v_owner     uuid;
  v_now       timestamptz := now();
begin
  if v_mentor_id is null or public.session_mentor_id(p_session_id) is distinct from v_mentor_id then
    raise exception 'not_found';
  end if;
  select * into v_session from public.sessions s where s.id = p_session_id;
  if v_session.status = 'cancelled' or v_session.starts_at > v_now then
    raise exception 'not_editable';
  end if;

  insert into public.session_notes (session_id, mentor_id, notes_html, saved_at)
  values (p_session_id, v_mentor_id, p_html, v_now)
  on conflict (session_id) do update set notes_html = excluded.notes_html, saved_at = v_now;

  -- Tell the startup notes are ready (in-app link only, as the notifications table requires).
  select st.owner_id into v_owner
  from public.startups st
  where st.id = public.session_startup_id(p_session_id);
  if v_owner is not null then
    insert into public.notifications (user_id, category, icon, title, body, href)
    values (v_owner, 'mentoring', 'edit_note', 'Session notes added',
            'Your mentor added notes for "' || left(v_session.topic, 80) || '".', '/startup/sessions');
  end if;

  perform public.write_audit('session.notes_saved', 'sessions', p_session_id::text, '{}'::jsonb);
  return v_now;
end;
$$;

revoke all on function public.save_session_notes(uuid, text) from public, anon;
grant execute on function public.save_session_notes(uuid, text) to authenticated;


-- ---------------------------------------------------------------------------
-- 20. request_association_change(kind, note): the mentor asks to renew, extend or close their
--     association with AmpliNxt (Mentor PRD M-24). AmpliNxt decides; a close is refused while
--     the mentor still has open startups (checked by the admin function).
-- ---------------------------------------------------------------------------
create function public.request_association_change(p_kind text, p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mentor_id uuid := public.my_mentor_id();
  v_id        uuid;
begin
  if v_mentor_id is null or public.my_mentor_status() not in ('active', 'association_ended') then
    raise exception 'not_allowed';
  end if;
  if p_kind not in ('renew', 'extend', 'close') then
    raise exception 'invalid_kind';
  end if;
  if char_length(coalesce(p_note, '')) > 500 then
    raise exception 'invalid_note';
  end if;

  insert into public.requests (type, sender_id, sender_role, mentor_id, payload)
  values ('association', (select auth.uid()), 'mentor', v_mentor_id,
          jsonb_build_object('kind', p_kind, 'note', trim(coalesce(p_note, ''))))
  returning id into v_id;

  perform public.write_audit('request.created', 'requests', v_id::text, jsonb_build_object('type', 'association', 'kind', p_kind));
  return v_id;
end;
$$;

revoke all on function public.request_association_change(text, text) from public, anon;
grant execute on function public.request_association_change(text, text) to authenticated;
