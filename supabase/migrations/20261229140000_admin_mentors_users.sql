-- ============================================================================
-- 20261229140000_admin_mentors_users.sql
--
-- Superadmin panel: Mentors (SA-14: invite, add, approve, association) and Users (SA-30: one list,
-- approve / block / unblock, export). Superadmin PRD §5, §6.4, §9. "Add investor" is in the next file.
--
-- Who may call: Super Admin and Reviewer (section "users" in superadmin/src/lib/auth/rbac.ts).
-- Investors belong to Investor Connect, so only a Super Admin may approve or block one.
--
-- Pattern (same as admin_core): role check first; a change, its audit row and its bell notification
-- are saved in one transaction; answers a screen explains are returned words.
--
-- Depends on: all earlier migrations.
-- Rollback: drop the functions, the view and the table below, put back auth_role() from
-- 20261229110000_admin_access.sql, then drop the columns added in part 1.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. New columns and one table.
-- ---------------------------------------------------------------------------
-- Temporary password of a mentor added by the team. The mentor login reads both; setting a new
-- password clears both (server, service role). The password itself is never stored here.
alter table public.profiles
  add column must_change_password     boolean not null default false,
  add column temp_password_expires_at timestamptz;

-- The name typed in "Invite mentor" (shown in the list; can prefill the signup form).
alter table public.invitations
  add column full_name text check (full_name is null or char_length(full_name) between 2 and 80);

-- Blocking sets mentors.status to 'blocked'; this keeps the old status, so unblocking can restore it.
alter table public.mentors add column status_before_block text;

-- The sign-in secret last issued to a mentor added by the team: how it works and its HASH only.
-- "Email to mentor" compares with the hash, so the panel can never email any other text.
-- RLS on and no policy: only the functions below can read it.
create table public.mentor_credentials (
  profile_id  uuid primary key references public.profiles (id) on delete cascade,
  method      text not null check (method in ('password', 'link')),
  secret_hash text not null check (char_length(secret_hash) between 32 and 128),
  expires_at  timestamptz not null,
  issued_by   uuid references public.profiles (id),
  issued_at   timestamptz not null default now()
);
alter table public.mentor_credentials enable row level security;
revoke all on table public.mentor_credentials from anon, authenticated;


-- ---------------------------------------------------------------------------
-- 2. auth_role(): same as in admin_access, plus: a temporary password that was not changed within
--    48 hours gives no access. The check is here so nobody can skip it by calling the API directly.
-- ---------------------------------------------------------------------------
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
    and not (p.must_change_password and coalesce(p.temp_password_expires_at <= now(), false))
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


-- ---------------------------------------------------------------------------
-- 3. Small helpers. Not callable from a browser (rights are at the end of the file).
-- ---------------------------------------------------------------------------
-- Today in India: terms are whole days there.
create function public.today_ist()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- End of a mentor's term that starts (or continues) on this day. The length is set ONLY here:
-- 12 months, the example in Mentor PRD open question 5 (to be confirmed by AmpliNxt).
create function public.mentor_term_end(p_from date)
returns date language sql immutable set search_path = ''
as $$ select (p_from + interval '12 months')::date $$;

-- Ends every open login of a person at once. Access is already refused by auth_role(), so a server
-- where this role may not touch the auth tables only logs a warning.
create function public.end_user_sessions(p_user_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from auth.sessions s where s.user_id = p_user_id;
exception when insufficient_privilege then
  raise warning 'end_user_sessions: no right to delete from auth.sessions';
end;
$$;

-- Is this email free for a new mentor? 'free', 'has_account' or 'invited' (an invitation still open).
create function public.mentor_email_state(p_email text)
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when exists (select 1 from public.profiles p where lower(p.email) = lower(btrim(p_email)))
      or exists (select 1 from auth.users u where lower(u.email) = lower(btrim(p_email)) and u.email_confirmed_at is not null) then 'has_account'
    when exists (select 1 from public.invitations i
                 where i.kind = 'mentor' and lower(i.email) = lower(btrim(p_email))
                   and i.used_at is null and i.revoked_at is null and i.expires_at > now()) then 'invited'
    else 'free'
  end
$$;


-- ---------------------------------------------------------------------------
-- 4. Invite a mentor (valid 7 days, Mentor PRD §2.1). Only the token's hash is stored.
-- ---------------------------------------------------------------------------
create function public.admin_invite_mentor(p_name text, p_email text, p_token_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
  v_state text;
  v_id    uuid;
begin
  perform public.require_reviewer();
  v_state := public.mentor_email_state(v_email);
  if v_state = 'has_account' then return 'already_user'; end if;
  if v_state = 'invited' then return 'already_invited'; end if;

  -- An invitation that ran out makes room for the new one.
  update public.invitations i set revoked_at = now()
  where i.kind = 'mentor' and lower(i.email) = v_email and i.used_at is null and i.revoked_at is null;
  insert into public.invitations (kind, email, full_name, token_hash, invited_by, expires_at)
  values ('mentor', v_email, btrim(p_name), p_token_hash, (select auth.uid()), now() + interval '7 days')
  returning id into v_id;
  perform public.write_audit('mentor.invited', 'invitations', v_id::text, jsonb_build_object('summary', btrim(p_name)));
  return 'sent';
exception when unique_violation then
  return 'already_invited';   -- two people invited the same email at the same moment
end;
$$;

-- The email could not be sent: take the invitation back, so the person can be invited again.
create function public.admin_cancel_mentor_invitation(p_token_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.require_reviewer();
  update public.invitations i set revoked_at = now()
  where i.kind = 'mentor' and i.token_hash = p_token_hash and i.used_at is null and i.revoked_at is null
  returning i.id into v_id;
  if v_id is not null then
    perform public.write_audit('mentor.invitation_cancelled', 'invitations', v_id::text, '{"reason": "The email could not be sent"}'::jsonb);
  end if;
end;
$$;


-- ---------------------------------------------------------------------------
-- 5. Add mentor (direct). The server creates the login account and uploads the files first; this
--    saves everything else in one transaction. The mentor is Active at once (PRD §6.4).
-- ---------------------------------------------------------------------------
create function public.admin_check_mentor_email(p_email text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_reviewer();
  return public.mentor_email_state(p_email);
end;
$$;

-- Stores a newly issued secret (hash only) and switches the older one off. Returns when it expires.
create function public.save_mentor_credential(p_user_id uuid, p_method text, p_secret_hash text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expires timestamptz := now() + interval '48 hours';
begin
  -- Every older set-password link stops working.
  update public.password_reset_links l set expires_at = now() where l.user_id = p_user_id and l.used_at is null and l.expires_at > now();
  if p_method = 'link' then
    insert into public.password_reset_links (user_id, token_hash, expires_at) values (p_user_id, p_secret_hash, v_expires);
  else
    update public.profiles p set must_change_password = true, temp_password_expires_at = v_expires where p.id = p_user_id;
  end if;
  insert into public.mentor_credentials as c (profile_id, method, secret_hash, expires_at, issued_by)
  values (p_user_id, p_method, p_secret_hash, v_expires, (select auth.uid()))
  on conflict (profile_id) do update
    set method = excluded.method, secret_hash = excluded.secret_hash, expires_at = excluded.expires_at,
        issued_by = excluded.issued_by, issued_at = now();
  insert into public.credential_events (user_id, actor_id, event)
  values (p_user_id, (select auth.uid()), case when p_method = 'link' then 'reset_link_sent' else 'temp_password_issued' end);
  return v_expires;
end;
$$;

-- p_profile: fullName, email, phone, city, state, linkedin, designation, organisation, experience (band),
--            bio, domains, otherDomains, skills, stages (the keys the mentor app stores).
-- p_documents: [{"type": "nda", "path": "...", "name": "...", "size": 123}, {"type": "moa", ...}]
create function public.admin_create_mentor(
  p_user_id uuid, p_profile jsonb, p_photo_path text, p_documents jsonb, p_method text, p_secret_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name    text := btrim(p_profile ->> 'fullName');
  v_today   date := public.today_ist();
  v_id      uuid;
  v_expires timestamptz;
begin
  perform public.require_reviewer();
  if public.mentor_email_state(p_profile ->> 'email') = 'invited' or exists (
    select 1 from public.profiles p where lower(p.email) = lower(btrim(p_profile ->> 'email'))) then
    raise exception 'email_taken';
  end if;
  if (select count(distinct d ->> 'type') from jsonb_array_elements(p_documents) d) <> 2 then
    raise exception 'missing_documents';
  end if;

  insert into public.profiles (id, role, full_name, email, phone)
  values (p_user_id, 'mentor', v_name, lower(btrim(p_profile ->> 'email')), p_profile ->> 'phone');

  insert into public.mentors (
    profile_id, status, added_by, city, state, linkedin, designation, organisation, experience, bio,
    domains, other_domains, skills, stages, photo_path, submitted_at, decided_by, decided_at, term_start, term_end)
  values (
    p_user_id, 'active', 'admin', p_profile ->> 'city', p_profile ->> 'state', nullif(p_profile ->> 'linkedin', ''),
    p_profile ->> 'designation', p_profile ->> 'organisation', p_profile ->> 'experience', p_profile ->> 'bio',
    array(select jsonb_array_elements_text(p_profile -> 'domains')),
    array(select jsonb_array_elements_text(p_profile -> 'otherDomains')),
    array(select jsonb_array_elements_text(p_profile -> 'skills')),
    array(select jsonb_array_elements_text(p_profile -> 'stages')),
    p_photo_path, now(), (select auth.uid()), now(), v_today, public.mentor_term_end(v_today))
  returning id into v_id;

  -- Verified, because the team supplied them. The virus scan is a separate state and stays pending.
  insert into public.mentor_documents (mentor_id, doc_type, storage_path, file_name, size_bytes, status, verified_by, verified_at)
  select v_id, d ->> 'type', d ->> 'path', left(d ->> 'name', 120), (d ->> 'size')::integer, 'verified', (select auth.uid()), now()
  from jsonb_array_elements(p_documents) d;

  v_expires := public.save_mentor_credential(p_user_id, p_method, p_secret_hash);
  perform public.write_audit('mentor.created', 'mentors', v_id::text, jsonb_build_object('summary', v_name));
  perform public.write_audit('mentor.credential_issued', 'mentors', v_id::text,
    jsonb_build_object('summary', v_name || case when p_method = 'link' then ' · set-password link' else ' · temporary password' end));
  return jsonb_build_object('mentor_id', v_id, 'expires_at', v_expires);
end;
$$;

-- "Reset password" / "Resend link": same method as last time. The server sends both hashes because only
-- the database knows the method. NULL = no such admin-added mentor, or the account is blocked.
create function public.admin_reissue_mentor_credential(p_mentor_id uuid, p_password_hash text, p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v         record;
  v_expires timestamptz;
begin
  perform public.require_reviewer();
  select p.id, p.full_name, p.email, coalesce(c.method, 'password') as method into v
  from public.mentors m
  join public.profiles p on p.id = m.profile_id
  left join public.mentor_credentials c on c.profile_id = p.id
  where m.id = p_mentor_id and m.added_by = 'admin' and p.status = 'active'
  for update of m;
  if v.id is null then return null; end if;

  v_expires := public.save_mentor_credential(v.id, v.method, case when v.method = 'link' then p_token_hash else p_password_hash end);
  if v.method = 'password' then
    perform public.end_user_sessions(v.id);   -- whoever is signed in with the old password is signed out
  end if;
  perform public.write_audit('mentor.credential_reset', 'mentors', p_mentor_id::text,
    jsonb_build_object('summary', v.full_name || case when v.method = 'link' then ' · set-password link' else ' · temporary password' end));
  return jsonb_build_object('user_id', v.id, 'full_name', v.full_name, 'email', v.email, 'method', v.method, 'expires_at', v_expires);
end;
$$;

-- "Email to mentor": answers only when the secret is the one last issued, still valid and not used yet.
create function public.admin_share_mentor_credential(p_mentor_id uuid, p_password_hash text, p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
begin
  perform public.require_reviewer();
  select p.full_name, p.email, c.method, c.expires_at into v
  from public.mentors m
  join public.profiles p on p.id = m.profile_id
  join public.mentor_credentials c on c.profile_id = p.id
  where m.id = p_mentor_id and p.status = 'active' and c.expires_at > now()
    and case c.method
      when 'password' then c.secret_hash = p_password_hash and p.must_change_password
      else c.secret_hash = p_token_hash and exists (
        select 1 from public.password_reset_links l where l.token_hash = c.secret_hash and l.used_at is null and l.expires_at > now())
    end;
  if v.email is null then return null; end if;
  perform public.write_audit('mentor.credential_emailed', 'mentors', p_mentor_id::text, jsonb_build_object('summary', v.full_name));
  return jsonb_build_object('full_name', v.full_name, 'email', v.email, 'method', v.method, 'expires_at', v.expires_at);
end;
$$;


-- ---------------------------------------------------------------------------
-- 6. The three lists of the Mentors page. Search is "contains", without wildcards.
-- ---------------------------------------------------------------------------
create function public.admin_mentor_invites(p_q text, p_page integer, p_size integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_size integer := least(greatest(p_size, 1), 100);
begin
  perform public.require_reviewer();
  return (
    with entries as (
      -- Emailed invitations. One that was replaced by a newer one is left out.
      select 'invitation' as kind, i.id, coalesce(i.full_name, i.email) as name, i.email, i.created_at as at,
             case when i.used_at is not null then 'accepted' when i.expires_at <= now() then 'expired' else 'sent' end as status,
             null::text as method
      from public.invitations i
      where i.kind = 'mentor' and i.revoked_at is null
      union all
      -- Mentors the team added directly.
      select 'admin_added', m.id, p.full_name, p.email, m.created_at, null, coalesce(c.method, 'password')
      from public.mentors m
      join public.profiles p on p.id = m.profile_id
      left join public.mentor_credentials c on c.profile_id = p.id
      where m.added_by = 'admin'
    ), hits as (
      select e.*, row_number() over (order by e.at desc, e.id) as rn
      from entries e
      where strpos(lower(e.name || ' ' || e.email), lower(coalesce(p_q, ''))) > 0 or coalesce(p_q, '') = ''
    )
    select jsonb_build_object(
      'total', (select count(*) from hits),
      'rows', coalesce((select jsonb_agg(to_jsonb(h) - 'rn' order by h.rn) from hits h
                        where h.rn > (greatest(p_page, 1) - 1) * v_size and h.rn <= greatest(p_page, 1) * v_size), '[]'::jsonb))
  );
end;
$$;

-- p_tab 'approve': onboarding + profile changes (a change the mentor took back is left out).
-- p_tab 'association': renew / extend / close. Waiting ones first, then the newest.
create function public.admin_mentor_requests(p_tab text, p_q text, p_page integer, p_size integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_size integer := least(greatest(p_size, 1), 100);
begin
  perform public.require_reviewer();
  return (
    with hits as (
      select r.id, p.full_name as name, r.type, r.payload ->> 'kind' as kind, r.status, r.created_at as at,
             row_number() over (order by r.status <> 'pending', r.created_at desc, r.id) as rn
      from public.requests r
      join public.mentors m on m.id = r.mentor_id
      join public.profiles p on p.id = m.profile_id
      where case when p_tab = 'association' then r.type = 'association'
                 else r.type in ('mentor_onboarding', 'profile_change') and r.status <> 'withdrawn' end
        and (coalesce(p_q, '') = '' or strpos(lower(p.full_name || ' ' || p.email), lower(p_q)) > 0)
    )
    select jsonb_build_object(
      'total', (select count(*) from hits),
      'rows', coalesce((select jsonb_agg(to_jsonb(h) - 'rn' order by h.rn) from hits h
                        where h.rn > (greatest(p_page, 1) - 1) * v_size and h.rn <= greatest(p_page, 1) * v_size), '[]'::jsonb))
  );
end;
$$;

-- One request with its mentor, for the Mentor review and Association pages. NULL = no such request.
create function public.admin_mentor_request(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_reviewer();
  return (
    select jsonb_build_object(
      'id', r.id, 'type', r.type, 'status', r.status, 'payload', r.payload, 'reason', r.reason, 'note', r.note, 'at', r.created_at,
      'mentor_id', m.id, 'name', p.full_name, 'email', p.email, 'phone', p.phone,
      'designation', m.designation, 'organisation', m.organisation, 'experience', m.experience, 'city', m.city,
      'domains', m.domains, 'other_domains', m.other_domains, 'skills', m.skills,
      'model', m.engagement_model, 'hours', m.hours_per_month, 'capacity', m.capacity, 'term_end', m.term_end,
      'open_startups', (select count(*) from public.mentor_assignments a where a.mentor_id = m.id and a.status <> 'ended'),
      'documents', coalesce((
        select jsonb_agg(jsonb_build_object('id', d.id, 'type', d.doc_type, 'name', d.file_name, 'status', d.status,
                                            'reason', d.reject_reason, 'infected', d.scan_status = 'infected') order by d.doc_type desc)
        from public.mentor_documents d where d.mentor_id = m.id), '[]'::jsonb))
    from public.requests r
    join public.mentors m on m.id = r.mentor_id
    join public.profiles p on p.id = m.profile_id
    where r.id = p_id and r.type in ('mentor_onboarding', 'profile_change', 'association'));
end;
$$;

-- Where a signed NDA / MoA is stored, after writing who opened it. NULL = no file, or an infected one.
create function public.admin_open_mentor_document(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
begin
  perform public.require_reviewer();
  select d.storage_path, d.file_name, d.doc_type, d.mentor_id, p.full_name into v
  from public.mentor_documents d
  join public.mentors m on m.id = d.mentor_id
  join public.profiles p on p.id = m.profile_id
  where d.id = p_id and d.scan_status <> 'infected';
  if v.storage_path is null then return null; end if;
  perform public.write_audit('mentor.document_opened', 'mentors', v.mentor_id::text,
    jsonb_build_object('summary', v.full_name || ' · ' || case v.doc_type when 'nda' then 'Signed NDA' else 'Signed MoA' end));
  return jsonb_build_object('path', v.storage_path, 'name', v.file_name);
end;
$$;


-- ---------------------------------------------------------------------------
-- 7. Decide an onboarding or a profile change (Mentors → Approve).
--    p_decision: 'approve' · 'changes' (onboarding only: items + note) · 'reject' (reason).
--    outcome: 'done' · 'not_pending' (decided, taken back or unknown) · 'blocked' (account is blocked)
--             · 'infected_document' (a signed file failed the virus scan).
--    The mentor row is locked first, in the same order as the mentor's own functions.
-- ---------------------------------------------------------------------------
create function public.admin_decide_mentor_request(p_id uuid, p_decision text, p_items text[], p_text text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r         public.requests;
  p         public.profiles;
  v_text    text := nullif(btrim(p_text), '');
  v_actor   uuid := (select auth.uid());
  v_today   date := public.today_ist();
  v_items   jsonb;
  v_field   text;
begin
  perform public.require_reviewer();
  if p_decision is null or p_decision not in ('approve', 'changes', 'reject') then raise exception 'bad_decision'; end if;
  if p_decision <> 'approve' and (v_text is null or char_length(v_text) > 300) then raise exception 'bad_reason'; end if;

  perform 1 from public.mentors m where m.id = (select q.mentor_id from public.requests q where q.id = p_id) for update;
  select * into r from public.requests q
  where q.id = p_id and q.mentor_id is not null and q.type in ('mentor_onboarding', 'profile_change') for update;
  if r.id is null or r.status <> 'pending' then return jsonb_build_object('outcome', 'not_pending'); end if;
  select pr.* into p from public.profiles pr join public.mentors m on m.profile_id = pr.id where m.id = r.mentor_id;
  if p.status <> 'active' then return jsonb_build_object('outcome', 'blocked'); end if;

  if r.type = 'mentor_onboarding' then
    if p_decision = 'approve' then
      if exists (select 1 from public.mentor_documents d where d.mentor_id = r.mentor_id and d.scan_status = 'infected') then
        return jsonb_build_object('outcome', 'infected_document');
      end if;
      update public.mentor_documents d set status = 'verified', reject_reason = null, verified_by = v_actor, verified_at = now()
      where d.mentor_id = r.mentor_id;
      update public.mentors m set status = 'active', review_note = null, change_items = '[]'::jsonb, not_approved_reason = null,
        decided_by = v_actor, decided_at = now(), term_start = v_today, term_end = public.mentor_term_end(v_today)
      where m.id = r.mentor_id;
      update public.requests q set status = 'accepted', decided_by = v_actor, decided_at = now() where q.id = r.id;
      perform public.write_audit('mentor.approved', 'mentors', r.mentor_id::text, jsonb_build_object('summary', p.full_name));
      perform public.notify_user(p.id, 'association', 'verified', 'You are now an AmpliNxt mentor',
        'Your onboarding is approved. Startups can see your profile.', '/mentor/dashboard');

    elsif p_decision = 'changes' then
      -- `step` is the onboarding step that fixes the item (6 = Upload & submit); `doc` = the file to upload again.
      select jsonb_agg(jsonb_build_object('item', x.item, 'step', x.step, 'doc', x.doc) order by x.pos) into v_items
      from (values (1, 'Personal details', 1, null), (2, 'Professional details', 2, null), (3, 'Expertise', 3, null),
                   (4, 'Signed NDA', 6, 'nda'), (5, 'Signed MoA', 6, 'moa')) x (pos, item, step, doc)
      where x.item = any (p_items);
      if v_items is null then raise exception 'bad_items'; end if;
      update public.mentor_documents d set status = 'rejected', reject_reason = v_text, verified_by = null, verified_at = null
      where d.mentor_id = r.mentor_id and d.doc_type in (select i ->> 'doc' from jsonb_array_elements(v_items) i);
      update public.mentors m set status = 'changes_requested', review_note = v_text, change_items = v_items,
        decided_by = v_actor, decided_at = now()
      where m.id = r.mentor_id;
      -- The request keeps its own copy, because the mentor row changes again at the next review.
      update public.requests q set status = 'changes_requested', note = v_text, payload = q.payload || jsonb_build_object('items', v_items),
        decided_by = v_actor, decided_at = now()
      where q.id = r.id;
      perform public.write_audit('mentor.changes_requested', 'mentors', r.mentor_id::text, jsonb_build_object(
        'summary', p.full_name || ': ' || (select string_agg(i ->> 'item', ', ') from jsonb_array_elements(v_items) i), 'reason', v_text));
      perform public.notify_user(p.id, 'association', 'edit_note', 'AmpliNxt asked for a few changes', v_text, '/mentor/onboarding/approval-status');

    else
      update public.mentors m set status = 'not_approved', not_approved_reason = v_text, decided_by = v_actor, decided_at = now()
      where m.id = r.mentor_id;
      update public.requests q set status = 'not_approved', reason = v_text, decided_by = v_actor, decided_at = now() where q.id = r.id;
      perform public.write_audit('mentor.not_approved', 'mentors', r.mentor_id::text, jsonb_build_object('summary', p.full_name, 'reason', v_text));
      perform public.notify_user(p.id, 'association', 'cancel', 'Your application was not approved', v_text, '/mentor/onboarding/approval-status');
    end if;

  else
    -- Profile change: the live value moves only on approval (startups saw the old one until now).
    if p_decision = 'changes' then raise exception 'bad_decision'; end if;
    v_field := case when r.payload ->> 'key' = 'organisation' then 'organisation' else 'engagement model' end;
    if p_decision = 'approve' then
      if r.payload ->> 'key' = 'organisation' then
        update public.mentors m set organisation = r.payload ->> 'to' where m.id = r.mentor_id;
      elsif r.payload ->> 'key' = 'model' then
        update public.mentors m set engagement_model = r.payload ->> 'to', engagement_note = nullif(r.payload ->> 'toNote', '') where m.id = r.mentor_id;
      else
        raise exception 'unknown_field';
      end if;
    end if;
    update public.requests q set status = case when p_decision = 'approve' then 'accepted' else 'rejected' end,
      reason = v_text, decided_by = v_actor, decided_at = now()
    where q.id = r.id;
    perform public.write_audit(case when p_decision = 'approve' then 'mentor.profile_change_accepted' else 'mentor.profile_change_rejected' end,
      'mentors', r.mentor_id::text, jsonb_build_object(
        'summary', p.full_name || ' · ' || v_field || ': ' || coalesce(r.payload ->> 'from', '—') || ' → ' || coalesce(r.payload ->> 'to', '—'), 'reason', v_text));
    perform public.notify_user(p.id, 'association', case when p_decision = 'approve' then 'check_circle' else 'cancel' end,
      case when p_decision = 'approve' then 'Your profile change is live' else 'Your profile change was not accepted' end,
      case when p_decision = 'approve' then 'Your new ' || v_field || ' is on your profile.' else 'Your ' || v_field || ' stays as it was. Reason: ' || v_text end,
      '/mentor/profile');
  end if;

  return jsonb_build_object('outcome', 'done', 'type', r.type, 'full_name', p.full_name, 'email', p.email);
end;
$$;


-- ---------------------------------------------------------------------------
-- 8. Decide an association request (Mentors → Association).
--    Extend: 12 more months after the current end. Renew: a new term from today that also keeps the days
--    left. Both open the portal again when the association had ended. Close: ends today, and is refused
--    ('open_startups') while the mentor still has New or Active startups.
-- ---------------------------------------------------------------------------
create function public.admin_decide_association(p_id uuid, p_approve boolean, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r         public.requests;
  m         public.mentors;
  p         public.profiles;
  v_reason  text := nullif(btrim(p_reason), '');
  v_today   date := public.today_ist();
  v_kind    text;
  v_end     date;
  v_body    text;
begin
  perform public.require_reviewer();
  if p_approve is null then raise exception 'bad_decision'; end if;
  if not p_approve and (v_reason is null or char_length(v_reason) > 300) then raise exception 'bad_reason'; end if;

  select * into m from public.mentors x where x.id = (select q.mentor_id from public.requests q where q.id = p_id) for update;
  select * into r from public.requests q where q.id = p_id and q.type = 'association' for update;
  if r.id is null or r.status <> 'pending' then return jsonb_build_object('outcome', 'not_pending'); end if;
  select * into p from public.profiles x where x.id = m.profile_id;
  if p.status <> 'active' then return jsonb_build_object('outcome', 'blocked'); end if;
  v_kind := r.payload ->> 'kind';

  if p_approve then
    if v_kind = 'close' then
      if exists (select 1 from public.mentor_assignments a where a.mentor_id = m.id and a.status <> 'ended') then
        return jsonb_build_object('outcome', 'open_startups');
      end if;
      -- Today, or the day it already ended. A term is at least one day long (check on the table).
      v_end := greatest(least(coalesce(m.term_end, v_today), v_today), m.term_start + 1);
      update public.mentors x set status = 'association_ended', term_end = v_end where x.id = m.id;
      v_body := 'Your association with AmpliNxt is closed. You can still read your past startups and sessions.';
    else
      v_end := public.mentor_term_end(greatest(coalesce(m.term_end, v_today), v_today));
      update public.mentors x set status = 'active', term_end = v_end,
        term_start = case when v_kind = 'renew' then v_today else coalesce(x.term_start, v_today) end
      where x.id = m.id;
      v_body := 'Your association now ends on ' || to_char(v_end, 'FMDD Mon YYYY') || '.';
    end if;
  else
    v_body := 'Reason: ' || v_reason;
  end if;

  update public.requests q set status = case when p_approve then 'accepted' else 'rejected' end,
    reason = v_reason, decided_by = (select auth.uid()), decided_at = now()
  where q.id = r.id;
  perform public.write_audit(case when p_approve then 'association.approved' else 'association.rejected' end, 'mentors', m.id::text,
    jsonb_build_object('summary', p.full_name || ' · ' || v_kind || case when p_approve then ' · ends ' || v_end::text else '' end, 'reason', v_reason));
  perform public.notify_user(p.id, 'association', case when p_approve then 'handshake' else 'cancel' end,
    'Your request to ' || v_kind || ' was ' || case when p_approve then 'approved' else 'not approved' end, v_body,
    case when (p_approve and v_kind = 'close') or (not p_approve and m.status = 'association_ended') then '/mentor/association-ended' else '/mentor/profile' end);
  return jsonb_build_object('outcome', 'done', 'kind', v_kind, 'full_name', p.full_name, 'email', p.email, 'message', v_body);
end;
$$;


-- ---------------------------------------------------------------------------
-- 9. Users: every startup, mentor and investor account in one list.
--    status: blocked = suspended account · pending = a mentor who is not approved yet, or an investor
--    waiting for approval · active = everyone else (a startup's progress is its application status).
--    Only the functions below read this view.
-- ---------------------------------------------------------------------------
create view public.user_directory as
select
  p.id, p.role::text as role, p.full_name, p.email, p.created_at,
  case p.role when 'startup' then coalesce(s.name, '')
              when 'mentor'  then concat_ws(', ', m.designation, m.organisation)
              else coalesce(i.firm, '') end as organisation,
  s.cohort_id, c.name as cohort_name,
  case when p.status <> 'active' or m.status = 'blocked' or i.status = 'blocked' then 'blocked'
       when p.role = 'mentor' and coalesce(m.status, 'onboarding') not in ('active', 'association_ended') then 'pending'
       when p.role = 'investor' and i.status = 'pending' then 'pending'
       else 'active' end as status,
  s.id as startup_id, m.id as mentor_id, m.status as mentor_status
from public.profiles p
left join public.startups  s on s.owner_id = p.id
left join public.cohorts   c on c.id = s.cohort_id
left join public.mentors   m on m.profile_id = p.id
left join public.investors i on i.profile_id = p.id
where p.role in ('startup', 'mentor', 'investor');
revoke all on table public.user_directory from anon, authenticated;

create function public.admin_users_page(p_role text, p_status text, p_cohort uuid, p_sort text, p_q text, p_page integer, p_size integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_size  integer := least(greatest(p_size, 1), 100);
  v_from  integer := (greatest(p_page, 1) - 1) * v_size;
  v_super boolean := public.is_super_admin();
begin
  perform public.require_reviewer();
  return (
    with hits as (   -- every filter except the role (the tabs count per role)
      select d.* from public.user_directory d
      where (p_status is null or d.status = p_status)
        and (p_cohort is null or d.cohort_id = p_cohort)
        and (coalesce(p_q, '') = '' or strpos(lower(d.full_name || ' ' || d.email || ' ' || d.organisation), lower(p_q)) > 0)
    ), listed as (
      select h.*, row_number() over (order by
               case when p_sort = 'az' then lower(h.full_name) end,
               case when p_sort = 'old' then h.created_at end,
               h.created_at desc, h.id) as rn
      from hits h where p_role is null or h.role = p_role
    )
    select jsonb_build_object(
      'total', (select count(*) from listed),
      'tabs', (select jsonb_build_object('all', count(*), 'startup', count(*) filter (where h.role = 'startup'),
                 'mentor', count(*) filter (where h.role = 'mentor'), 'investor', count(*) filter (where h.role = 'investor')) from hits h),
      'summary', (select jsonb_build_object('total', count(*), 'startups', count(*) filter (where d.role = 'startup'),
                    'mentors', count(*) filter (where d.role = 'mentor'), 'investors', count(*) filter (where d.role = 'investor'),
                    'pending', count(*) filter (where d.status = 'pending'), 'blocked', count(*) filter (where d.status = 'blocked'))
                  from public.user_directory d),
      'cohorts', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.start_date desc) from public.cohorts c), '[]'::jsonb),
      'rows', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', l.id, 'role', l.role, 'full_name', l.full_name, 'organisation', l.organisation, 'email', l.email,
          'cohort_name', l.cohort_name, 'status', l.status, 'created_at', l.created_at,
          -- What this admin may do with the row (the change function checks the same rules).
          'can_change', l.role <> 'investor' or v_super,
          'can_approve', case l.role when 'mentor' then l.status = 'pending' and l.mentor_status = 'pending_approval'
                                     when 'investor' then l.status = 'pending' and v_super else false end,
          -- Which record "View" opens.
          'application_id', (select a.id from public.applications a where a.startup_id = l.startup_id order by a.submitted_at desc limit 1),
          'review_id', (select r.id from public.requests r where r.mentor_id = l.mentor_id and r.type = 'mentor_onboarding' order by r.created_at desc limit 1),
          'mentor_id', l.mentor_id, 'mentor_open', coalesce(l.mentor_status in ('active', 'association_ended'), false)
        ) order by l.rn)
        from listed l where l.rn > v_from and l.rn <= v_from + v_size), '[]'::jsonb))
  );
end;
$$;

-- Approve, block or unblock (all of them or none, one transaction). Moves that do not fit a person are
-- skipped. Returns one entry per person found: {id, email, full_name, role, changed, blocked}.
create function public.admin_set_user_status(p_ids uuid[], p_change text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  d         record;
  v_changed boolean;
  v_result  jsonb := '[]'::jsonb;
begin
  perform public.require_reviewer();
  if p_change is null or p_change not in ('approve', 'block', 'unblock') then raise exception 'bad_change'; end if;
  if coalesce(cardinality(p_ids), 0) not between 1 and 50 then raise exception 'bad_ids'; end if;

  -- Lock in a fixed order (mentor rows, then profiles), so two admins cannot block each other's change.
  perform 1 from public.mentors m where m.profile_id = any (p_ids) order by m.id for update;
  perform 1 from public.profiles p where p.id = any (p_ids) order by p.id for update;

  for d in select u.* from public.user_directory u where u.id = any (p_ids) order by u.id loop
    v_changed := false;
    if d.role = 'investor' and not public.is_super_admin() then
      null;   -- Investor Connect is Super Admin only
    elsif p_change = 'approve' and d.status = 'pending' and d.role = 'mentor' then
      -- The same rules as Mentors → Approve (documents verified, term, notification, audit row).
      v_changed := coalesce((
        select public.admin_decide_mentor_request(r.id, 'approve', null, null) ->> 'outcome' = 'done'
        from public.requests r where r.mentor_id = d.mentor_id and r.type = 'mentor_onboarding' and r.status = 'pending'), false);
    elsif p_change = 'approve' and d.status = 'pending' and d.role = 'investor' then
      update public.investors i set status = 'active' where i.profile_id = d.id;
      perform public.write_audit('user.approved', 'profiles', d.id::text, jsonb_build_object('summary', d.full_name || ' · investor'));
      v_changed := true;
    elsif p_change = 'block' and d.status <> 'blocked' then
      update public.profiles p set status = 'suspended' where p.id = d.id;   -- auth_role() gives nothing from now on
      -- A mentor still in onboarding keeps that status: an incomplete profile cannot have any other.
      update public.mentors m set status_before_block = m.status, status = 'blocked' where m.profile_id = d.id and m.status not in ('onboarding', 'blocked');
      update public.investors i set status = 'blocked' where i.profile_id = d.id;
      perform public.end_user_sessions(d.id);
      perform public.write_audit('user.blocked', 'profiles', d.id::text, jsonb_build_object('summary', d.full_name || ' · ' || d.role));
      v_changed := true;
    elsif p_change = 'unblock' and d.status = 'blocked' then
      update public.profiles p set status = 'active' where p.id = d.id;
      update public.mentors m set status = coalesce(m.status_before_block, 'active'), status_before_block = null where m.profile_id = d.id and m.status = 'blocked';
      update public.investors i set status = 'active' where i.profile_id = d.id and i.status = 'blocked';
      perform public.write_audit('user.unblocked', 'profiles', d.id::text, jsonb_build_object('summary', d.full_name || ' · ' || d.role));
      v_changed := true;
    end if;
    v_result := v_result || jsonb_build_object('id', d.id, 'email', d.email, 'full_name', d.full_name, 'role', d.role, 'changed', v_changed,
      'blocked', (select u.status = 'blocked' from public.user_directory u where u.id = d.id));
  end loop;
  return v_result;
end;
$$;

-- Rows for "Export CSV". Personal data leaves the panel here, so the export itself is logged.
create function public.admin_export_users(p_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows jsonb;
begin
  perform public.require_reviewer();
  if coalesce(cardinality(p_ids), 0) not between 1 and 50 then raise exception 'bad_ids'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('full_name', d.full_name, 'role', d.role, 'organisation', d.organisation,
                                               'email', d.email, 'cohort_name', d.cohort_name, 'status', d.status) order by lower(d.full_name), d.id), '[]'::jsonb)
  into v_rows from public.user_directory d where d.id = any (p_ids);
  perform public.write_audit('users.exported', 'profiles', null,
    jsonb_build_object('summary', jsonb_array_length(v_rows) || case when jsonb_array_length(v_rows) = 1 then ' user' else ' users' end));
  return v_rows;
end;
$$;


-- ---------------------------------------------------------------------------
-- 10. Who may call. Helpers: nobody from a browser. admin_*: signed-in people (each checks the role).
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'today_ist()', 'mentor_term_end(date)', 'end_user_sessions(uuid)', 'mentor_email_state(text)',
    'save_mentor_credential(uuid, text, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'admin_invite_mentor(text, text, text)', 'admin_cancel_mentor_invitation(text)', 'admin_check_mentor_email(text)',
    'admin_create_mentor(uuid, jsonb, text, jsonb, text, text)', 'admin_reissue_mentor_credential(uuid, text, text)',
    'admin_share_mentor_credential(uuid, text, text)', 'admin_mentor_invites(text, integer, integer)',
    'admin_mentor_requests(text, text, integer, integer)', 'admin_mentor_request(uuid)', 'admin_open_mentor_document(uuid)',
    'admin_decide_mentor_request(uuid, text, text[], text)', 'admin_decide_association(uuid, boolean, text)',
    'admin_users_page(text, text, uuid, text, text, integer, integer)', 'admin_set_user_status(uuid[], text)',
    'admin_export_users(uuid[])'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
