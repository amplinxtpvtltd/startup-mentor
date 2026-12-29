-- ============================================================================
-- 20261229180000_signup_flows.sql
--
-- Signup and forgot-password for startups and mentors, mentor invitations, and the missing parts of
-- the registration wizard (Startup PRD S-02 to S-08, Mentor PRD M-02 to M-06).
--
-- How a code is checked: the browser holds a random token in an httpOnly cookie; the database holds
-- only hashes of the token and of the code. All checks run in one transaction on a locked row.
--
-- Depends on: foundation, startup_registration, mentors, admin_access (login_locks, helpers).
-- Rollback: drop the functions, tables and columns created here.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. auth_flows: one signup or one forgot-password attempt. Server only (RLS on, no policy).
-- ---------------------------------------------------------------------------
create table public.auth_flows (
  id                uuid primary key default gen_random_uuid(),
  kind              text not null check (kind in ('signup', 'reset')),
  token_hash        text not null unique,
  user_id           uuid references auth.users (id) on delete cascade,   -- NULL for "forgot password" with an unknown email
  email             text not null check (char_length(email) between 3 and 254),
  data              jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 8000),  -- signup answers; never a password
  code_hash         text not null,
  code_expires_at   timestamptz not null default now() + interval '10 minutes',
  attempts          smallint not null default 0,
  locked_until      timestamptz,
  sends             smallint not null default 1,
  last_sent_at      timestamptz not null default now(),
  verified_at       timestamptz,
  finished_at       timestamptz,
  created_at        timestamptz not null default now()
);
create index auth_flows_email_idx on public.auth_flows (lower(email), created_at desc);
alter table public.auth_flows enable row level security;
revoke all on table public.auth_flows from anon, authenticated;
grant select, insert, update, delete on table public.auth_flows to service_role;

-- Checks a code. Answers: ok · incorrect (with attempts left) · expired · locked (5 wrong codes: 15 minutes).
create function public.check_auth_flow_code(p_token_hash text, p_kind text, p_code_hash text)
returns table (status text, attempts_left integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.auth_flows;
begin
  select * into v from public.auth_flows f where f.token_hash = p_token_hash and f.kind = p_kind for update;
  if v.id is null or v.finished_at is not null or v.created_at < now() - interval '2 hours' then
    return query select 'expired', 0; return;
  end if;
  if v.locked_until > now() then
    return query select 'locked', 0; return;
  end if;
  if v.code_expires_at <= now() or v.verified_at is not null then
    return query select 'expired', 0; return;
  end if;
  if v.code_hash = p_code_hash and v.user_id is not null then
    update public.auth_flows f set verified_at = now() where f.id = v.id;
    return query select 'ok', 0; return;
  end if;
  if v.attempts + 1 >= 5 then
    update public.auth_flows f set attempts = 0, locked_until = now() + interval '15 minutes' where f.id = v.id;
    return query select 'locked', 0; return;
  end if;
  update public.auth_flows f set attempts = f.attempts + 1 where f.id = v.id;
  return query select 'incorrect', 5 - (v.attempts + 1);
end;
$$;

-- "Resend code": a new code replaces the old one. Returns the row to email, or nothing when it is too
-- soon (30 seconds), locked, finished, or 6 codes were sent already.
create function public.renew_auth_flow_code(p_token_hash text, p_kind text, p_code_hash text)
returns table (email text, known boolean)
language sql
security definer
set search_path = ''
as $$
  update public.auth_flows f
  set code_hash = p_code_hash, code_expires_at = now() + interval '10 minutes', sends = f.sends + 1, last_sent_at = now()
  where f.token_hash = p_token_hash and f.kind = p_kind and f.verified_at is null and f.finished_at is null
    and f.sends < 6 and f.last_sent_at <= now() - interval '30 seconds'
    and (f.locked_until is null or f.locked_until <= now()) and f.created_at > now() - interval '2 hours'
  returning f.email, f.user_id is not null
$$;


-- ---------------------------------------------------------------------------
-- 2. signup_details: the answers that belong to no other table, and the time of consent (DPDP Act).
-- ---------------------------------------------------------------------------
create table public.signup_details (
  profile_id        uuid primary key references public.profiles (id) on delete cascade,
  method            text not null check (method in ('email', 'google', 'invite')),
  email_type        text check (email_type is null or email_type in ('personal', 'company')),
  organisation      text check (organisation is null or char_length(organisation) <= 120),
  referral          text check (referral is null or char_length(referral) <= 120),
  terms_accepted_at timestamptz not null default now()
);
alter table public.signup_details enable row level security;
revoke all on table public.signup_details from anon, authenticated;
grant select on table public.signup_details to authenticated;
grant select, insert on table public.signup_details to service_role;
create policy signup_details_select_own on public.signup_details
  for select to authenticated using (profile_id = (select auth.uid()));
create policy signup_details_select_admin on public.signup_details
  for select to authenticated using ((select public.can_review()));

-- NULL = the phone number was typed at signup but never checked with a code (no SMS / WhatsApp provider yet).
alter table public.profiles add column phone_verified_at timestamptz;


-- ---------------------------------------------------------------------------
-- 3. finish_signup(flow): the account becomes real, in one transaction: profile with its role,
--    signup answers, the mentor row and used invitation, audit row, and a bell note for AmpliNxt.
--    Called by the server only, after the email was proven (code, or Google).
-- ---------------------------------------------------------------------------
create function public.finish_signup(p_flow_id uuid)
returns public.app_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  v        public.auth_flows;
  v_role   public.app_role;
  v_invite uuid;
begin
  select * into v from public.auth_flows f where f.id = p_flow_id and f.kind = 'signup' for update;
  if v.id is null or v.verified_at is null or v.finished_at is not null or v.user_id is null then
    raise exception 'flow_not_ready';
  end if;
  v_role := (v.data ->> 'role')::public.app_role;
  -- A person can sign up only as a startup or a mentor. Team roles come from a Super Admin's invitation.
  if v_role is null or v_role not in ('startup', 'mentor') then
    raise exception 'bad_role';
  end if;

  v_invite := (v.data ->> 'invitation_id')::uuid;
  if v_invite is not null then
    -- Use the invitation up. Of two tabs at the same moment only one gets here.
    update public.invitations i set used_at = now()
    where i.id = v_invite and i.kind = 'mentor' and lower(i.email) = lower(v.email)
      and i.used_at is null and i.revoked_at is null and i.expires_at > now();
    if not found then raise exception 'invitation_not_valid'; end if;
  end if;

  insert into public.profiles (id, role, full_name, email, phone)
  values (v.user_id, v_role, v.data ->> 'full_name', lower(v.email), v.data ->> 'phone');
  insert into public.signup_details (profile_id, method, email_type, organisation, referral)
  values (v.user_id, coalesce(v.data ->> 'method', 'email'), v.data ->> 'email_type', v.data ->> 'organisation', v.data ->> 'referral');
  if v_role = 'mentor' then
    insert into public.mentors (profile_id, added_by, invitation_id)
    values (v.user_id, case when v_invite is null then 'self' else 'invite' end, v_invite);
  end if;

  update public.auth_flows f set finished_at = now() where f.id = v.id;
  insert into public.audit_log (actor_id, actor_role, action, entity, entity_id, details)
  values (v.user_id, v_role, 'account.created', 'profiles', v.user_id::text,
          jsonb_build_object('summary', (v.data ->> 'full_name') || ' as ' || v_role::text));
  return v_role;
end;
$$;

-- The login account with this email, if any (the Auth service has no search by email).
create function public.auth_user_id_by_email(p_email text)
returns uuid language sql stable security definer set search_path = ''
as $$ select u.id from auth.users u where lower(u.email) = lower(p_email) limit 1 $$;


-- ---------------------------------------------------------------------------
-- 4. An expired mentor invitation: the mentor asks for a new one, once per link.
-- ---------------------------------------------------------------------------
alter table public.invitations add column renewal_requested_at timestamptz;

create function public.request_new_invitation(p_token_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  update public.invitations i set renewal_requested_at = now()
  where i.token_hash = p_token_hash and i.kind = 'mentor' and i.used_at is null and i.renewal_requested_at is null
  returning i.email into v_email;
  if v_email is not null then
    perform public.notify_team(array['super_admin', 'reviewer']::public.app_role[], 'mentors', 'forward_to_inbox',
      'A mentor asks for a new invitation', v_email || ' opened an invitation that is no longer valid.', '/mentors?tab=invite');
    perform public.write_audit('invitation.renewal_requested', 'invitations', null, jsonb_build_object('summary', v_email));
  end if;
  return exists (select 1 from public.invitations i where i.token_hash = p_token_hash and i.kind = 'mentor');
end;
$$;


-- ---------------------------------------------------------------------------
-- 5. Registration wizard: logo, founder photos, "Remove" on a document, and sending the application.
--    Files live in the private bucket `photos`, in the founder's own folder.
-- ---------------------------------------------------------------------------
alter table public.startups add column logo_path text check (logo_path is null or char_length(logo_path) between 3 and 400);
alter table public.startup_team add column photo_path text check (photo_path is null or char_length(photo_path) between 3 and 400);

create function public.remove_startup_document(p_doc_type text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.my_startup_state() is distinct from 'REGISTERING' then
    raise exception 'not_registering';
  end if;
  delete from public.startup_documents d where d.startup_id = public.my_startup_id() and d.doc_type = p_doc_type;
end;
$$;

-- Sends the application (submit_registration does the checks), then keeps the logo (the trigger
-- startup_team_keep_photo keeps the photos) and tells the AmpliNxt team. A path outside the founder's own folder is ignored.
create function public.send_registration()
returns table (ref_id text, submitted_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_own    text := (select auth.uid())::text || '/%';
  v_drafts jsonb;
  v_id     uuid;
  v_sent   record;
begin
  select * into v_sent from public.submit_registration();
  select s.id, s.registration_drafts into v_id, v_drafts from public.startups s where s.owner_id = (select auth.uid());

  update public.startups s set logo_path = v_drafts #>> '{step1,logoPath}'
  where s.id = v_id and v_drafts #>> '{step1,logoPath}' like v_own;

  perform public.notify_team(array['super_admin', 'reviewer']::public.app_role[], 'applications', 'fact_check',
    'New application', (select s.name from public.startups s where s.id = v_id) || ' (' || v_sent.ref_id || ')', '/applications');
  return query select v_sent.ref_id, v_sent.submitted_at;
end;
$$;

-- Founder photos. Submitting and "Edit profile" write the team rows again, so the photo uploaded in the
-- wizard is looked up for every new founder row: same name, and only a file in the founder's own folder.
create function public.keep_founder_photo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.photo_path is null then
    select f ->> 'photoPath' into new.photo_path
    from public.startups s
    cross join lateral jsonb_array_elements(coalesce(s.registration_drafts #> '{step2,founders}', '[]'::jsonb)) f
    where s.id = new.startup_id and btrim(f ->> 'name') = new.name and f ->> 'photoPath' like s.owner_id::text || '/%'
    limit 1;
  end if;
  return new;
end;
$$;
create trigger startup_team_keep_photo before insert on public.startup_team
  for each row when (new.kind = 'founder') execute function public.keep_founder_photo();


-- ---------------------------------------------------------------------------
-- 6. Bell notes for AmpliNxt when a startup asks for something (mentors: mentor_portal_gaps §9b).
--    Session requests are for the Super Admin only; applications work is also for Reviewers.
-- ---------------------------------------------------------------------------
create function public.tell_team_about_startup_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := (select s.name from public.startups s where s.id = new.startup_id);
begin
  if new.type = 'session' then
    perform public.notify_team(array['super_admin']::public.app_role[], 'requests', 'event', 'New session request',
      v_name || ' asked for a session with '
        || coalesce((select p.full_name from public.mentors m join public.profiles p on p.id = m.profile_id where m.id = new.mentor_id), 'a mentor') || '.',
      '/requests/' || new.id);
  elsif new.type = 'profile_change'
    -- Saving the profile again sends a waiting change again: tell the team only the first time.
    and not exists (select 1 from public.requests r where r.startup_id = new.startup_id and r.type = 'profile_change' and r.id <> new.id
                    and r.status = 'withdrawn' and r.payload = new.payload and r.created_at > now() - interval '1 day') then
    perform public.notify_team(array['super_admin', 'reviewer']::public.app_role[], 'applications', 'edit_note', 'Startup profile change to review',
      v_name || ' asked to change: ' || (new.payload ->> 'field') || '.', '/applications/profile-edits/' || new.id);
  end if;
  return null;
end;
$$;
create trigger requests_tell_team_startup after insert on public.requests
  for each row when (new.sender_role = 'startup' and new.status = 'pending')
  execute function public.tell_team_about_startup_request();

-- Both signed onboarding documents are sent together, so one of the two rows is enough for one note.
create function public.tell_team_about_onboarding_documents()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_application uuid := (select a.id from public.applications a where a.startup_id = new.startup_id and a.status = 'selected'
                         order by a.submitted_at desc limit 1);
begin
  perform public.notify_team(array['super_admin', 'reviewer']::public.app_role[], 'applications', 'verified_user', 'Signed documents to verify',
    (select s.name from public.startups s where s.id = new.startup_id) || ' sent the signed onboarding documents.',
    coalesce('/applications/onboarding/' || v_application, '/applications?tab=onboarding'));
  return null;
end;
$$;
create trigger onboarding_documents_tell_team after update of status on public.onboarding_documents
  for each row when (new.kind = 'agreement' and new.status = 'pending' and old.status = 'uploaded')
  execute function public.tell_team_about_onboarding_documents();


-- ---------------------------------------------------------------------------
-- 7. Who may call what.
-- ---------------------------------------------------------------------------
revoke all on function public.check_auth_flow_code(text, text, text) from public, anon, authenticated;
revoke all on function public.renew_auth_flow_code(text, text, text) from public, anon, authenticated;
revoke all on function public.finish_signup(uuid)                    from public, anon, authenticated;
revoke all on function public.auth_user_id_by_email(text)            from public, anon, authenticated;
revoke all on function public.request_new_invitation(text)           from public, anon, authenticated;
grant execute on function public.check_auth_flow_code(text, text, text) to service_role;
grant execute on function public.renew_auth_flow_code(text, text, text) to service_role;
grant execute on function public.finish_signup(uuid)                    to service_role;
grant execute on function public.auth_user_id_by_email(text)            to service_role;
grant execute on function public.request_new_invitation(text)           to service_role;
revoke all on function public.remove_startup_document(text) from public, anon;
revoke all on function public.send_registration()           from public, anon;
grant execute on function public.remove_startup_document(text) to authenticated;
grant execute on function public.send_registration()           to authenticated;
-- The app now sends through send_registration(); nobody calls the inner step directly.
revoke execute on function public.submit_registration() from authenticated;
-- Trigger functions: never called directly.
revoke all on function public.keep_founder_photo()                   from public, anon, authenticated;
revoke all on function public.tell_team_about_startup_request()      from public, anon, authenticated;
revoke all on function public.tell_team_about_onboarding_documents() from public, anon, authenticated;
