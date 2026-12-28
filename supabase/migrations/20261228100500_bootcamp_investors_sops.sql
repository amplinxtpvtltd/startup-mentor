-- ============================================================================
-- 20261228100500_bootcamp_investors_sops.sql
--
-- Boot Camp, Investor Connect and SOPs (Startup PRD S-12 and S-16, Superadmin PRD 6.5, 6.7, 6.8).
-- It creates:
--   bootcamp_sessions, bootcamp_registrations, view my_bootcamp_sessions,
--   functions register_bootcamp_session, join_bootcamp_waitlist   (seat check under a row lock)
--   investors, investor_prefs, investor_startup_shares, investor_intros, view my_investor_meetings,
--   function save_investor_prefs
--   sops, view published_sops
--
-- Depends on: foundation, startup_registration, requests_mentoring (requests.investor_id FK).
--
-- Column names of bootcamp_sessions, investors and sops follow the Superadmin app
-- (production/superadmin/src/lib/bootcamp.ts, investors.ts, sops.ts). Creating sessions,
-- publishing, attendance, adding investors, sharing profiles, deciding intros and managing
-- SOPs are `admin_*` / Edge Functions of the Superadmin app (later migration).
--
-- Rules: RLS on every table, revoke-then-grant, security definer + search_path = '',
-- the browser never writes tables directly. Errors are short codes the app translates.
-- ============================================================================


-- ===========================================================================
-- BOOT CAMP
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. bootcamp_sessions: live workshops for onboarded startups (Startup PRD S-12).
--    Draft until published; only published sessions are shown to startups.
-- ---------------------------------------------------------------------------
create table public.bootcamp_sessions (
  id                uuid primary key default gen_random_uuid(),
  topic             text not null check (char_length(topic) between 3 and 160),
  speaker_name      text check (speaker_name is null or char_length(speaker_name) between 2 and 80),
  speaker_role      text check (speaker_role is null or char_length(speaker_role) between 2 and 80),
  starts_at         timestamptz not null,
  duration_minutes  smallint not null check (duration_minutes in (30, 45, 60, 90)),
  capacity          integer not null check (capacity between 1 and 1000),       -- seats
  meeting_link      text check (meeting_link is null or (meeting_link ~ '^https://' and char_length(meeting_link) <= 500)),
  slides_path       text check (slides_path is null or char_length(slides_path) between 3 and 400),
  published         boolean not null default false,
  created_by        uuid references public.profiles (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index bootcamp_sessions_starts_idx on public.bootcamp_sessions (starts_at) where published;

create trigger bootcamp_sessions_set_updated_at
  before update on public.bootcamp_sessions
  for each row execute function public.set_updated_at();

alter table public.bootcamp_sessions enable row level security;
revoke all on table public.bootcamp_sessions from anon, authenticated;
grant select on table public.bootcamp_sessions to authenticated;

-- Startups read the view below (link time window); admins read the table.
create policy bootcamp_sessions_select_admin on public.bootcamp_sessions
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 2. bootcamp_registrations: a startup's seat (or waitlist place) in a session, and attendance.
-- ---------------------------------------------------------------------------
create table public.bootcamp_registrations (
  session_id            uuid not null references public.bootcamp_sessions (id) on delete cascade,
  startup_id            uuid not null references public.startups (id) on delete cascade,
  status                text not null default 'registered' check (status in ('registered', 'waitlist', 'cancelled')),
  registered_at         timestamptz not null default now(),
  attended              boolean,                     -- NULL until AmpliNxt marks attendance
  attendance_marked_by  uuid references public.profiles (id),
  attendance_marked_at  timestamptz,
  primary key (session_id, startup_id)
);

create index bootcamp_registrations_startup_idx on public.bootcamp_registrations (startup_id);

alter table public.bootcamp_registrations enable row level security;
revoke all on table public.bootcamp_registrations from anon, authenticated;
grant select on table public.bootcamp_registrations to authenticated;

create policy bootcamp_registrations_select_own on public.bootcamp_registrations
  for select to authenticated
  using (startup_id = (select public.my_startup_id()));

create policy bootcamp_registrations_select_admin on public.bootcamp_registrations
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 3. my_bootcamp_sessions: what an ONBOARDED startup sees (Startup PRD S-12).
--      my_status  open | registered | full | waitlist
--      join link  only when registered, from 15 minutes before the start until the end
--    Slides are opened through a short-lived signed link from the server (has_slides only here).
-- ---------------------------------------------------------------------------
create view public.my_bootcamp_sessions
with (security_barrier = true)
as
select
  b.id,
  b.topic                                         as title,
  b.speaker_name                                  as speaker,
  b.speaker_role                                  as role,
  b.starts_at,
  b.duration_minutes,
  b.capacity,
  greatest(b.capacity - seats.taken, 0)           as seats_left,
  case
    when r.status = 'registered' then 'registered'
    when r.status = 'waitlist'   then 'waitlist'
    when seats.taken >= b.capacity then 'full'
    else 'open'
  end                                             as my_status,
  case
    when r.status = 'registered'
     and now() >= b.starts_at - interval '15 minutes'
     and now() <= b.starts_at + make_interval(mins => b.duration_minutes)
    then b.meeting_link
  end                                             as meeting_link,
  r.attended,
  b.slides_path is not null                       as has_slides
from public.bootcamp_sessions b
cross join lateral (
  select count(*)::integer as taken
  from public.bootcamp_registrations x
  where x.session_id = b.id and x.status = 'registered'
) seats
left join public.bootcamp_registrations r
  on r.session_id = b.id and r.startup_id = (select public.my_startup_id())
where b.published
  and (select public.my_startup_state()) = 'ONBOARDED';

revoke all on table public.my_bootcamp_sessions from anon, authenticated;
grant select on table public.my_bootcamp_sessions to authenticated;


-- ---------------------------------------------------------------------------
-- 4. register_bootcamp_session(session): takes one seat (Startup PRD S-12).
--    Locks the session row first, so two startups cannot both take the last seat
--    (the count and the insert happen inside the same lock). Returns 'registered'.
-- ---------------------------------------------------------------------------
create function public.register_bootcamp_session(p_session_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_startup_id uuid := public.my_startup_id();
  v_session    public.bootcamp_sessions%rowtype;
  v_taken      integer;
begin
  if v_startup_id is null or public.my_startup_state() <> 'ONBOARDED' then
    raise exception 'not_onboarded';
  end if;

  select * into v_session from public.bootcamp_sessions b where b.id = p_session_id for update;
  if v_session.id is null or not v_session.published then
    raise exception 'not_found';
  end if;
  if v_session.starts_at <= now() then
    raise exception 'already_started';
  end if;

  select count(*) into v_taken
  from public.bootcamp_registrations r
  where r.session_id = p_session_id and r.status = 'registered' and r.startup_id <> v_startup_id;
  if v_taken >= v_session.capacity then
    raise exception 'full';
  end if;

  insert into public.bootcamp_registrations (session_id, startup_id, status)
  values (p_session_id, v_startup_id, 'registered')
  on conflict (session_id, startup_id) do update set status = 'registered', registered_at = now();

  perform public.write_audit('bootcamp.registered', 'bootcamp_sessions', p_session_id::text, '{}'::jsonb);
  return 'registered';
end;
$$;

revoke all on function public.register_bootcamp_session(uuid) from public, anon;
grant execute on function public.register_bootcamp_session(uuid) to authenticated;


-- ---------------------------------------------------------------------------
-- 5. join_bootcamp_waitlist(session): joins the waitlist of a FULL session. AmpliNxt emails
--    when a seat opens. Returns 'waitlist'.
-- ---------------------------------------------------------------------------
create function public.join_bootcamp_waitlist(p_session_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_startup_id uuid := public.my_startup_id();
  v_session    public.bootcamp_sessions%rowtype;
  v_taken      integer;
begin
  if v_startup_id is null or public.my_startup_state() <> 'ONBOARDED' then
    raise exception 'not_onboarded';
  end if;

  select * into v_session from public.bootcamp_sessions b where b.id = p_session_id for update;
  if v_session.id is null or not v_session.published then
    raise exception 'not_found';
  end if;
  if v_session.starts_at <= now() then
    raise exception 'already_started';
  end if;

  select count(*) into v_taken
  from public.bootcamp_registrations r
  where r.session_id = p_session_id and r.status = 'registered';
  if v_taken < v_session.capacity then
    raise exception 'seats_available';     -- register instead
  end if;

  insert into public.bootcamp_registrations (session_id, startup_id, status)
  values (p_session_id, v_startup_id, 'waitlist')
  on conflict (session_id, startup_id) do nothing;   -- already registered or waiting: keep it

  perform public.write_audit('bootcamp.waitlisted', 'bootcamp_sessions', p_session_id::text, '{}'::jsonb);
  return 'waitlist';
end;
$$;

revoke all on function public.join_bootcamp_waitlist(uuid) from public, anon;
grant execute on function public.join_bootcamp_waitlist(uuid) to authenticated;


-- ===========================================================================
-- INVESTOR CONNECT
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 6. investors: investor accounts added by AmpliNxt (the investor portal is later).
--    Investor email is AmpliNxt-only: it lives in `profiles` and is never shown to a startup.
-- ---------------------------------------------------------------------------
create table public.investors (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null unique references public.profiles (id) on delete cascade,
  firm        text not null check (char_length(firm) between 2 and 120),
  title       text check (title is null or char_length(title) between 2 and 80),     -- e.g. "Partner"
  focus       text check (focus is null or char_length(focus) <= 300),
  status      text not null default 'active' check (status in ('active', 'pending', 'blocked')),
  added_by    uuid references public.profiles (id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger investors_set_updated_at
  before update on public.investors
  for each row execute function public.set_updated_at();

-- Investor intro requests now point at a real investor.
alter table public.requests
  add constraint requests_investor_fk foreign key (investor_id) references public.investors (id) on delete cascade;

alter table public.investors enable row level security;
revoke all on table public.investors from anon, authenticated;
grant select on table public.investors to authenticated;

create policy investors_select_own on public.investors
  for select to authenticated
  using (profile_id = (select auth.uid()));

-- Investor Connect is Super Admin only (Superadmin PRD 4.2).
create policy investors_select_super_admin on public.investors
  for select to authenticated
  using ((select public.is_super_admin()));


-- ---------------------------------------------------------------------------
-- 7. investor_prefs: the startup's choice to be visible to investors and what to share
--    (Startup PRD S-16). Valuation is off unless the startup ticks it.
-- ---------------------------------------------------------------------------
create table public.investor_prefs (
  startup_id       uuid primary key references public.startups (id) on delete cascade,
  visible          boolean not null default false,
  share_profile    boolean not null default true,
  share_deck       boolean not null default true,
  share_traction   boolean not null default true,
  share_valuation  boolean not null default false,
  opted_in_at      timestamptz,                    -- last time `visible` was switched on
  updated_at       timestamptz not null default now()
);

create trigger investor_prefs_set_updated_at
  before update on public.investor_prefs
  for each row execute function public.set_updated_at();

alter table public.investor_prefs enable row level security;
revoke all on table public.investor_prefs from anon, authenticated;
grant select on table public.investor_prefs to authenticated;

create policy investor_prefs_select_own on public.investor_prefs
  for select to authenticated
  using (startup_id = (select public.my_startup_id()));

create policy investor_prefs_select_super_admin on public.investor_prefs
  for select to authenticated
  using ((select public.is_super_admin()));


-- ---------------------------------------------------------------------------
-- 8. investor_startup_shares: which startup profiles AmpliNxt shared with which investor.
--    Created by the admin function (only for startups that opted in).
-- ---------------------------------------------------------------------------
create table public.investor_startup_shares (
  investor_id  uuid not null references public.investors (id) on delete cascade,
  startup_id   uuid not null references public.startups (id) on delete cascade,
  shared_by    uuid references public.profiles (id),
  shared_at    timestamptz not null default now(),
  primary key (investor_id, startup_id)
);

alter table public.investor_startup_shares enable row level security;
revoke all on table public.investor_startup_shares from anon, authenticated;
grant select on table public.investor_startup_shares to authenticated;

create policy investor_startup_shares_select_super_admin on public.investor_startup_shares
  for select to authenticated
  using ((select public.is_super_admin()));


-- ---------------------------------------------------------------------------
-- 9. investor_intros: a meeting AmpliNxt arranged after accepting an investor's intro request.
--    The startup sees only these accepted intros, through the view below.
-- ---------------------------------------------------------------------------
create table public.investor_intros (
  id                uuid primary key default gen_random_uuid(),
  request_id        uuid unique references public.requests (id),
  investor_id       uuid not null references public.investors (id) on delete cascade,
  startup_id        uuid not null references public.startups (id) on delete cascade,
  message           text not null default '' check (char_length(message) <= 1000),   -- the intro message as accepted
  meeting_at        timestamptz not null,
  duration_minutes  smallint not null check (duration_minutes between 15 and 180),
  meeting_link      text check (meeting_link is null or (meeting_link ~ '^https://' and char_length(meeting_link) <= 500)),
  status            text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_by        uuid references public.profiles (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index investor_intros_startup_idx on public.investor_intros (startup_id, meeting_at);

create trigger investor_intros_set_updated_at
  before update on public.investor_intros
  for each row execute function public.set_updated_at();

alter table public.investor_intros enable row level security;
revoke all on table public.investor_intros from anon, authenticated;
grant select on table public.investor_intros to authenticated;

create policy investor_intros_select_super_admin on public.investor_intros
  for select to authenticated
  using ((select public.is_super_admin()));


-- ---------------------------------------------------------------------------
-- 10. my_investor_meetings: the signed-in startup's investor meetings (Startup PRD S-16).
--     Investor name, title, firm and focus only (never email or phone). The meeting link only
--     for scheduled meetings, from 15 minutes before the start until the end.
-- ---------------------------------------------------------------------------
create view public.my_investor_meetings
with (security_barrier = true)
as
select
  i.id,
  p.full_name           as name,
  inv.title             as role,
  inv.firm,
  inv.focus,
  i.message,
  i.meeting_at,
  i.duration_minutes,
  i.status,
  case
    when i.status = 'scheduled'
     and now() >= i.meeting_at - interval '15 minutes'
     and now() <= i.meeting_at + make_interval(mins => i.duration_minutes)
    then i.meeting_link
  end                   as meeting_link
from public.investor_intros i
join public.investors inv on inv.id = i.investor_id
join public.profiles p on p.id = inv.profile_id
where i.startup_id = (select public.my_startup_id())
  and i.status <> 'cancelled';

revoke all on table public.my_investor_meetings from anon, authenticated;
grant select on table public.my_investor_meetings to authenticated;


-- ---------------------------------------------------------------------------
-- 11. save_investor_prefs(visible, share): saves the startup's visibility and sharing choices
--     (Startup PRD S-16). Only ONBOARDED startups. `p_share` = { profile, deck, traction,
--     valuation } booleans; missing keys keep their safe defaults (valuation stays off).
-- ---------------------------------------------------------------------------
create function public.save_investor_prefs(p_visible boolean, p_share jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_startup_id uuid := public.my_startup_id();
begin
  if v_startup_id is null or public.my_startup_state() <> 'ONBOARDED' then
    raise exception 'not_onboarded';
  end if;
  if p_visible is null or p_share is null or jsonb_typeof(p_share) <> 'object' then
    raise exception 'invalid_prefs';
  end if;
  -- Only the four known keys are accepted.
  if exists (select 1 from jsonb_object_keys(p_share) k where k not in ('profile', 'deck', 'traction', 'valuation')) then
    raise exception 'invalid_prefs';
  end if;

  insert into public.investor_prefs as ip
    (startup_id, visible, share_profile, share_deck, share_traction, share_valuation, opted_in_at)
  values (
    v_startup_id, p_visible,
    coalesce((p_share ->> 'profile')::boolean, true),
    coalesce((p_share ->> 'deck')::boolean, true),
    coalesce((p_share ->> 'traction')::boolean, true),
    coalesce((p_share ->> 'valuation')::boolean, false),
    case when p_visible then now() end)
  on conflict (startup_id) do update set
    visible         = excluded.visible,
    share_profile   = excluded.share_profile,
    share_deck      = excluded.share_deck,
    share_traction  = excluded.share_traction,
    share_valuation = excluded.share_valuation,
    -- Keep the first opt-in time while it stays on; record a new one when switched back on.
    opted_in_at     = case when excluded.visible and not ip.visible then now()
                           when excluded.visible then ip.opted_in_at
                           else null end;

  perform public.write_audit('investor_prefs.saved', 'startups', v_startup_id::text,
                             jsonb_build_object('visible', p_visible, 'share', p_share));
end;
$$;

revoke all on function public.save_investor_prefs(boolean, jsonb) from public, anon;
grant execute on function public.save_investor_prefs(boolean, jsonb) to authenticated;


-- ===========================================================================
-- SOPs
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 12. sops: standard operating procedures AmpliNxt publishes for startups (Superadmin PRD 6.8).
--     The file is in the private bucket `sop` (PDF, 10 MB). Super Admin manages them.
-- ---------------------------------------------------------------------------
create table public.sops (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 3 and 160),
  version     text not null check (char_length(version) between 1 and 20),
  file_path   text not null check (char_length(file_path) between 3 and 400),
  file_name   text not null check (char_length(file_name) between 1 and 120),
  status      text not null default 'draft' check (status in ('draft', 'published')),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles (id)
);

create trigger sops_set_updated_at
  before update on public.sops
  for each row execute function public.set_updated_at();

alter table public.sops enable row level security;
revoke all on table public.sops from anon, authenticated;
grant select on table public.sops to authenticated;

create policy sops_select_super_admin on public.sops
  for select to authenticated
  using ((select public.is_super_admin()));


-- ---------------------------------------------------------------------------
-- 13. published_sops: published SOPs for startups past registration, without `updated_by`
--     or the storage path (the file is opened through a short-lived signed link from the server).
--     Where startups read them is still open (Superadmin PRD open question 6).
-- ---------------------------------------------------------------------------
create view public.published_sops
with (security_barrier = true)
as
select s.id, s.title, s.version, s.file_name, s.updated_at
from public.sops s
where s.status = 'published'
  and (select public.my_startup_state()) is not null
  and (select public.my_startup_state()) <> 'REGISTERING';

revoke all on table public.published_sops from anon, authenticated;
grant select on table public.published_sops to authenticated;
