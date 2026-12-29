-- ============================================================================
-- 20261229110000_admin_access.sql
--
-- Safe sign-in for the Superadmin panel, and the small helpers every admin function uses
-- (Superadmin PRD §2.2, System Design §3, §4, §11).
--
-- WHY admin_sessions: Supabase gives a working token for a correct PASSWORD alone. If the 6-digit
-- code were checked only by the app, someone with a stolen admin password could call the API
-- directly and skip the code. So the database keeps the list of sessions that passed the code, and
-- auth_role() gives an admin role ONLY to those sessions. Every policy already uses auth_role().
--
-- Tables here have RLS on and NO policy: only the server (service_role) and the functions below
-- can touch them.
--
-- Depends on: foundation.
-- Rollback: put back auth_role() from the foundation file, then drop what is created here.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. admin_sessions: sessions that passed password AND code. Ends after 30 minutes without use.
-- ---------------------------------------------------------------------------
create table public.admin_sessions (
  session_id   uuid primary key,          -- the `session_id` claim in the Supabase token
  user_id      uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index admin_sessions_user_idx on public.admin_sessions (user_id);
alter table public.admin_sessions enable row level security;
revoke all on table public.admin_sessions from anon, authenticated;

-- The session id inside the caller's token, or NULL.
create function public.current_session_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id', '')::uuid
$$;
revoke all on function public.current_session_id() from public, anon;
grant execute on function public.current_session_id() to authenticated;

-- Same job as before (role of the signed-in, active person), plus: an AmpliNxt team role counts only
-- in a session that passed the login code and was used in the last 30 minutes.
create or replace function public.auth_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.status = 'active'
    and (
      p.role not in ('super_admin', 'reviewer', 'viewer')
      or exists (
        select 1 from public.admin_sessions s
        where s.session_id = public.current_session_id()
          and s.user_id = p.id
          and s.last_seen_at > now() - interval '30 minutes'
      )
    )
$$;

-- admin_me(): who is signed in, for every panel page. No row = not signed in to the panel.
-- Also moves the 30-minute clock (at most one write a minute).
create function public.admin_me()
returns table (id uuid, full_name text, email text, role public.app_role)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    return;
  end if;
  update public.admin_sessions s set last_seen_at = now()
  where s.session_id = public.current_session_id() and s.last_seen_at < now() - interval '1 minute';
  return query select p.id, p.full_name, p.email, p.role from public.profiles p where p.id = (select auth.uid());
end;
$$;
revoke all on function public.admin_me() from public, anon;
grant execute on function public.admin_me() to authenticated;

-- admin_sign_out(): ends this panel session at once, even if the token is still valid.
create function public.admin_sign_out()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_admin() then
    perform public.write_audit('admin.logout', 'profiles', (select auth.uid())::text, '{}'::jsonb);
  end if;
  delete from public.admin_sessions where session_id = public.current_session_id() and user_id = (select auth.uid());
end;
$$;
revoke all on function public.admin_sign_out() from public, anon;
grant execute on function public.admin_sign_out() to authenticated;


-- ---------------------------------------------------------------------------
-- 2. login_locks: wrong passwords and codes, counted per account and per IP address.
--    `key` is a hash made by the server, so no email or IP is kept in readable form.
-- ---------------------------------------------------------------------------
create table public.login_locks (
  key          text primary key check (char_length(key) between 8 and 128),
  failures     integer not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now()
);
alter table public.login_locks enable row level security;
revoke all on table public.login_locks from anon, authenticated;

-- Seconds until the key may try again (0 = not locked).
create function public.login_lock_seconds(p_key text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select greatest(0, ceil(extract(epoch from l.locked_until - now())))::integer
                   from public.login_locks l where l.key = p_key), 0)
$$;

-- Counts one wrong try. After p_max tries the key is locked for p_minutes and the count starts again.
-- Tries older than p_minutes are forgotten. Returns what the login page needs to know.
create function public.login_failed(p_key text, p_max integer, p_minutes integer)
returns table (attempts_left integer, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.login_locks;
begin
  insert into public.login_locks as l (key, failures) values (p_key, 1)
  on conflict (key) do update
    set failures = case when l.updated_at < now() - make_interval(mins => p_minutes) then 1 else l.failures + 1 end,
        updated_at = now()
  returning * into v_row;

  if v_row.failures >= p_max then
    update public.login_locks set failures = 0, locked_until = now() + make_interval(mins => p_minutes) where key = p_key;
    return query select 0, p_minutes * 60;
  else
    return query select p_max - v_row.failures, 0;
  end if;
end;
$$;

create function public.login_succeeded(p_key text)
returns void language sql security definer set search_path = ''
as $$ delete from public.login_locks where key = p_key $$;


-- ---------------------------------------------------------------------------
-- 3. admin_login_challenges: one row per "password was right, code sent". Only a keyed hash of the
--    code is stored. 10 minutes, one use, and a new code replaces the old one.
-- ---------------------------------------------------------------------------
create table public.admin_login_challenges (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  code_hash    text not null,
  expires_at   timestamptz not null default now() + interval '10 minutes',
  last_sent_at timestamptz not null default now(),
  sends        smallint not null default 1,
  used_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index admin_login_challenges_user_idx on public.admin_login_challenges (user_id, created_at desc);
alter table public.admin_login_challenges enable row level security;
revoke all on table public.admin_login_challenges from anon, authenticated;

-- Checks a code and uses it up in one step (two requests at once cannot both win).
-- Returns 'ok', 'wrong' or 'expired' (unknown, used or too old).
create function public.use_admin_login_code(p_challenge_id uuid, p_code_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.admin_login_challenges;
begin
  select * into v from public.admin_login_challenges where id = p_challenge_id for update;
  if v.id is null or v.used_at is not null or v.expires_at <= now() then
    return 'expired';
  end if;
  if v.code_hash <> p_code_hash then
    return 'wrong';
  end if;
  update public.admin_login_challenges set used_at = now() where id = v.id;
  return 'ok';
end;
$$;

-- "Resend code": stores the new code's hash. False when it is too soon (30 s), used up, or 5 codes were sent.
create function public.renew_admin_login_code(p_challenge_id uuid, p_code_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.admin_login_challenges
  set code_hash = p_code_hash, sends = sends + 1, last_sent_at = now(), expires_at = now() + interval '10 minutes'
  where id = p_challenge_id and used_at is null and sends < 5
    and last_sent_at <= now() - interval '30 seconds'
    and created_at > now() - interval '30 minutes';
  return found;
end;
$$;


-- ---------------------------------------------------------------------------
-- 4. password_reset_links: emailed one-time links (48 hours). Only the hash of the token is stored.
-- ---------------------------------------------------------------------------
create table public.password_reset_links (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '48 hours',
  used_at    timestamptz,
  created_at timestamptz not null default now()
);
create index password_reset_links_user_idx on public.password_reset_links (user_id, created_at desc);
alter table public.password_reset_links enable row level security;
revoke all on table public.password_reset_links from anon, authenticated;


-- ---------------------------------------------------------------------------
-- 5. email_log: every email the server tried to send. Never the text, a code or a link.
--    The Dashboard warns about failed ones.
-- ---------------------------------------------------------------------------
create table public.email_log (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  template text not null check (char_length(template) between 1 and 60),
  to_email text not null check (char_length(to_email) between 3 and 254),
  status   text not null check (status in ('sent', 'failed')),
  error    text check (error is null or char_length(error) <= 300)
);
create index email_log_failed_idx on public.email_log (at desc) where status = 'failed';
alter table public.email_log enable row level security;
revoke all on table public.email_log from anon, authenticated;
grant select on table public.email_log to authenticated;
create policy email_log_select_super_admin on public.email_log
  for select to authenticated using ((select public.is_super_admin()));


-- ---------------------------------------------------------------------------
-- 6. Rights of the server (service_role) on this file's objects. Nobody else may call these.
-- ---------------------------------------------------------------------------
revoke all on function public.login_lock_seconds(text)                  from public, anon, authenticated;
revoke all on function public.login_failed(text, integer, integer)      from public, anon, authenticated;
revoke all on function public.login_succeeded(text)                     from public, anon, authenticated;
revoke all on function public.use_admin_login_code(uuid, text)          from public, anon, authenticated;
revoke all on function public.renew_admin_login_code(uuid, text)        from public, anon, authenticated;
grant execute on function public.login_lock_seconds(text)               to service_role;
grant execute on function public.login_failed(text, integer, integer)   to service_role;
grant execute on function public.login_succeeded(text)                  to service_role;
grant execute on function public.use_admin_login_code(uuid, text)       to service_role;
grant execute on function public.renew_admin_login_code(uuid, text)     to service_role;
grant select, insert, update, delete on table public.admin_sessions, public.login_locks,
  public.admin_login_challenges, public.password_reset_links to service_role;
grant select, insert on table public.email_log to service_role;


-- ---------------------------------------------------------------------------
-- 7. Helpers for the admin_* functions in the next migrations. Not callable from a browser:
--    only our own `security definer` functions use them.
-- ---------------------------------------------------------------------------
-- Stops with "not_allowed" unless the caller is a Super Admin.
create function public.require_super_admin()
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_super_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;

-- Stops with "not_allowed" unless the caller is a Super Admin or a Reviewer.
create function public.require_reviewer()
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.can_review() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;

-- Adds a bell notification for one person. Long text is cut to the column limits.
create function public.notify_user(p_user_id uuid, p_category text, p_icon text, p_title text, p_body text, p_href text)
returns void language sql security definer set search_path = ''
as $$
  insert into public.notifications (user_id, category, icon, title, body, href)
  select p_user_id, p_category, p_icon, left(p_title, 160), left(coalesce(p_body, ''), 500), p_href
  where p_user_id is not null
$$;

-- Adds the same notification for every active team member with one of the roles.
create function public.notify_team(p_roles public.app_role[], p_category text, p_icon text, p_title text, p_body text, p_href text)
returns void language sql security definer set search_path = ''
as $$
  insert into public.notifications (user_id, category, icon, title, body, href)
  select p.id, p_category, p_icon, left(p_title, 160), left(coalesce(p_body, ''), 500), p_href
  from public.profiles p
  where p.status = 'active' and p.role = any (p_roles) and p.role in ('super_admin', 'reviewer', 'viewer')
$$;

revoke all on function public.require_super_admin() from public, anon, authenticated;
revoke all on function public.require_reviewer()    from public, anon, authenticated;
revoke all on function public.notify_user(uuid, text, text, text, text, text)                from public, anon, authenticated;
revoke all on function public.notify_team(public.app_role[], text, text, text, text, text)   from public, anon, authenticated;
grant execute on function public.notify_user(uuid, text, text, text, text, text)              to service_role;
grant execute on function public.notify_team(public.app_role[], text, text, text, text, text) to service_role;
