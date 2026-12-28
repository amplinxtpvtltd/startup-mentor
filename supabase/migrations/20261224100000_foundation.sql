-- ============================================================================
-- 20261224100000_foundation.sql
--
-- Foundation of the AECO Collective database (System Design sections 3, 5, 6, 11).
-- It creates: roles, `profiles`, the access helper functions, the JWT role hook,
-- `audit_log`, `notifications`, `support_messages`, `invitations`, `credential_events`.
--
-- Rules used in every migration of this project:
--  1. Row-level security (RLS) is ON for every table. No policy = nobody can read it.
--  2. Supabase gives the `anon` and `authenticated` roles full table rights by default.
--     We REVOKE that first, then GRANT only what is needed (least privilege).
--  3. Functions that run with owner rights (`security definer`) always set
--     `search_path = ''` and use full names (public.xxx), so nobody can hijack them.
--  4. Secrets are never stored here: invitation tokens are kept as a hash only.
--
-- Run once, in file order:
--   sudo docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 < this_file.sql
-- Take a backup first (pg_dump) so you can roll back.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. Roles (System Design section 3). One role per account; the user cannot change it.
-- ---------------------------------------------------------------------------
create type public.app_role as enum (
  'startup',      -- founder (one login per startup in v1)
  'mentor',
  'investor',     -- later
  'super_admin',  -- AmpliNxt team: full access
  'reviewer',     -- AmpliNxt team: works on applications, onboarding, mentors
  'viewer'        -- AmpliNxt team: read-only dashboards and reports
);


-- ---------------------------------------------------------------------------
-- 2. Small shared trigger: keep `updated_at` correct on every update.
-- ---------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


-- ---------------------------------------------------------------------------
-- 3. profiles: one row per signed-up person (id = the Supabase Auth user id).
--    The row is created by a server function after signup (added in a later
--    migration), never directly by the browser, so nobody can pick their own role.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        public.app_role not null,
  full_name   text not null check (char_length(full_name) between 1 and 120),
  email       text not null check (char_length(email) between 3 and 254),
  phone       text check (phone is null or char_length(phone) between 7 and 20),
  status      text not null default 'active' check (status in ('active', 'suspended')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- One account per email address, whatever the letter case (System Design section 5).
create unique index profiles_email_unique on public.profiles (lower(email));

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

-- Least privilege: the browser may only READ. Changes go through server functions.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;

-- A person reads their own row.
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));


-- ---------------------------------------------------------------------------
-- 4. Access helper functions. Every policy in the project uses these.
--    They look the role up in `profiles` (not only in the token), so removing
--    or suspending someone takes effect immediately, not after the token expires.
-- ---------------------------------------------------------------------------

-- The role of the signed-in person, or NULL (not signed in, no profile, or suspended).
create function public.auth_role()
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
$$;

-- Any AmpliNxt team member (Super Admin, Reviewer, Viewer).
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.auth_role() in ('super_admin', 'reviewer', 'viewer'), false)
$$;

-- Can change data: Super Admin or Reviewer. The Viewer is read-only at the database level.
create function public.can_review()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.auth_role() in ('super_admin', 'reviewer'), false)
$$;

create function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.auth_role() = 'super_admin', false)
$$;

-- Only signed-in people may call the helpers. `anon` (not signed in) may not.
revoke all on function public.auth_role()      from public, anon;
revoke all on function public.is_admin()       from public, anon;
revoke all on function public.can_review()     from public, anon;
revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.auth_role()      to authenticated;
grant execute on function public.is_admin()       to authenticated;
grant execute on function public.can_review()     to authenticated;
grant execute on function public.is_super_admin() to authenticated;

-- Admins read every profile (this is where contact details are visible; System Design section 6).
create policy profiles_select_admin on public.profiles
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 5. Auth hook: puts the role into the login token as the claim `user_role`
--    (System Design section 3). The app's middleware reads it to send the person
--    to the right portal. RLS does NOT trust it; RLS uses auth_role() above.
--    Switch it on in the Auth settings (GOTRUE_HOOK_CUSTOM_ACCESS_TOKEN_*).
-- ---------------------------------------------------------------------------
create function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_claims jsonb := event -> 'claims';
  v_role   public.app_role;
begin
  select p.role into v_role
  from public.profiles p
  where p.id = (event ->> 'user_id')::uuid
    and p.status = 'active';

  -- No profile yet (signup not completed) = no role claim.
  if v_role is not null then
    v_claims := jsonb_set(v_claims, '{user_role}', to_jsonb(v_role::text));
  end if;

  return jsonb_set(event, '{claims}', v_claims);
end;
$$;

-- Only the Auth service may run the hook; nobody else.
grant usage on schema public to supabase_auth_admin;
revoke all on function public.custom_access_token_hook(jsonb) from public, anon, authenticated;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;


-- ---------------------------------------------------------------------------
-- 6. audit_log: who did what and when (System Design section 11).
--    Append-only: updates, deletes and truncates are blocked by a trigger.
--    Never put passwords, tokens or codes in `details`.
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  actor_id   uuid,                              -- NULL for system jobs
  actor_role public.app_role,
  action     text not null check (char_length(action) between 1 and 80),
  entity     text not null check (char_length(entity) between 1 and 80),
  entity_id  text,
  details    jsonb not null default '{}'::jsonb
);

create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_entity_idx on public.audit_log (entity, entity_id);

create function public.audit_log_block_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only';
end;
$$;

create trigger audit_log_no_update_delete
  before update or delete on public.audit_log
  for each row execute function public.audit_log_block_changes();

create trigger audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function public.audit_log_block_changes();

alter table public.audit_log enable row level security;
revoke all on table public.audit_log from anon, authenticated;
grant select on table public.audit_log to authenticated;

-- Only the Super Admin reads the audit log (Superadmin PRD section 4.2).
create policy audit_log_select_super_admin on public.audit_log
  for select to authenticated
  using ((select public.is_super_admin()));

-- The one way to write an audit row. Other database functions call it, so a
-- status change and its audit row are saved together. It is NOT callable from the browser.
create function public.write_audit(
  p_action    text,
  p_entity    text,
  p_entity_id text default null,
  p_details   jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_log (actor_id, actor_role, action, entity, entity_id, details)
  values ((select auth.uid()), public.auth_role(), p_action, p_entity, p_entity_id, coalesce(p_details, '{}'::jsonb));
end;
$$;

revoke all on function public.write_audit(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.write_audit(text, text, text, jsonb) to service_role;


-- ---------------------------------------------------------------------------
-- 7. notifications: the source of the bell panel, email and SMS (System Design section 9).
--    A person reads and marks their own. Rows are created by server functions only.
-- ---------------------------------------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  category    text not null check (char_length(category) between 1 and 40),  -- e.g. application, mentoring, sessions, requests
  icon        text check (icon is null or char_length(icon) <= 60),          -- Material Symbols name
  title       text not null check (char_length(title) between 1 and 160),
  body        text not null default '' check (char_length(body) <= 500),
  href        text check (href is null or (href like '/%' and href not like '//%')),  -- in-app link only, never an outside address
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
revoke all on table public.notifications from anon, authenticated;
grant select on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;   -- the only thing a person may change

create policy notifications_select_own on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy notifications_mark_read_own on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- The bell updates live (Realtime respects the policies above).
alter publication supabase_realtime add table public.notifications;


-- ---------------------------------------------------------------------------
-- 8. support_messages: "Support" and "Help & support" boxes (10 to 500 characters).
--    People can send but not read. Only the Super Admin reads the inbox.
-- ---------------------------------------------------------------------------
create table public.support_messages (
  id          uuid primary key default gen_random_uuid(),
  sender_id   uuid not null references public.profiles (id) on delete cascade,
  sender_role public.app_role not null,
  page        text check (page is null or char_length(page) <= 200),   -- the page the person was on
  message     text not null check (char_length(message) between 10 and 500),
  status      text not null default 'new' check (status in ('new', 'replied', 'closed')),
  handled_by  uuid references public.profiles (id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index support_messages_inbox_idx on public.support_messages (status, created_at desc);

create trigger support_messages_set_updated_at
  before update on public.support_messages
  for each row execute function public.set_updated_at();

alter table public.support_messages enable row level security;
revoke all on table public.support_messages from anon, authenticated;
grant select, insert on table public.support_messages to authenticated;
grant update (status, handled_by) on table public.support_messages to authenticated;

-- A startup or mentor sends a message as themselves only (role is checked, not trusted from the browser).
create policy support_messages_insert_own on public.support_messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and sender_role = (select public.auth_role())
    and (select public.auth_role()) in ('startup', 'mentor', 'investor')
  );

create policy support_messages_select_super_admin on public.support_messages
  for select to authenticated
  using ((select public.is_super_admin()));

create policy support_messages_update_super_admin on public.support_messages
  for update to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));


-- ---------------------------------------------------------------------------
-- 9. invitations: mentor invitations and admin-team invitations.
--    Only a HASH of the one-time token is stored. The link itself is sent by the
--    server (Edge Function) and never saved. The browser cannot read this table;
--    a server function checks a token later (added in a later migration).
-- ---------------------------------------------------------------------------
create table public.invitations (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('mentor', 'admin_team')),
  email       text not null check (char_length(email) between 3 and 254),
  admin_role  public.app_role check (admin_role is null or admin_role in ('super_admin', 'reviewer', 'viewer')),
  token_hash  text not null unique,
  invited_by  uuid references public.profiles (id),
  expires_at  timestamptz not null,           -- mentor: 7 days (Mentor PRD). Admin team: set by the server.
  used_at     timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now(),
  -- An admin-team invitation must say which team role it gives; a mentor one must not.
  check ((kind = 'admin_team') = (admin_role is not null))
);

-- At most one open invitation per email and kind (System Design section 5).
create unique index invitations_one_open_per_email
  on public.invitations (lower(email), kind)
  where used_at is null and revoked_at is null;

alter table public.invitations enable row level security;
revoke all on table public.invitations from anon, authenticated;
grant select on table public.invitations to authenticated;   -- admins only, through the policy below

-- Reviewers and Super Admins see mentor invitations; only the Super Admin sees team invitations.
create policy invitations_select_admin on public.invitations
  for select to authenticated
  using (
    (select public.is_super_admin())
    or (kind = 'mentor' and (select public.can_review()))
  );


-- ---------------------------------------------------------------------------
-- 10. credential_events: a record that a temporary password or reset link was
--     issued (who, for whom, when). The secret itself is NEVER stored.
-- ---------------------------------------------------------------------------
create table public.credential_events (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  user_id     uuid not null references public.profiles (id) on delete cascade,   -- the account concerned
  actor_id    uuid references public.profiles (id),                               -- who issued it
  event       text not null check (event in ('temp_password_issued', 'reset_link_sent', 'invite_sent', 'password_changed'))
);

create index credential_events_user_idx on public.credential_events (user_id, at desc);

alter table public.credential_events enable row level security;
revoke all on table public.credential_events from anon, authenticated;
grant select on table public.credential_events to authenticated;

create policy credential_events_select_super_admin on public.credential_events
  for select to authenticated
  using ((select public.is_super_admin()));
