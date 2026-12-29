-- ============================================================================
-- 20261229120000_admin_core.sql
--
-- Superadmin panel: menu badges, Dashboard, Cohorts, Team and roles, Audit log
-- (Superadmin PRD §6.1, §6.2, §6.9, §9).
--
-- Pattern used by every admin_* function:
--   * `security definer` with an empty search_path, and the role check is the FIRST line.
--   * A change and its audit row are saved in the same transaction. Audit `details` uses
--     {"summary": "what, in words", "reason": "why"}; the Audit log page shows both.
--   * A refusal the screen explains is a returned word ('name_taken'); "not allowed" is an error.
--
-- Depends on: all earlier migrations. Rollback: drop the functions below (no table is changed).
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. Work that is waiting, per area. NULL = this role may not see it.
--    Super Admin: all. Reviewer: applications and mentors. Viewer: none (PRD §4.2).
-- ---------------------------------------------------------------------------
create function public.admin_shell_counts()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'requests', case when public.is_super_admin() then
      (select count(*) from public.requests r
       where r.status = 'pending' and r.type in ('session', 'reschedule_cancel', 'offer_to_mentor', 'investor_intro')) end,
    'support', case when public.is_super_admin() then
      (select count(*) from public.support_messages m where m.status = 'new') end,
    'applications', case when public.can_review() then
      (select count(*) from public.applications a where a.status in ('submitted', 'under_review'))
      + (select count(distinct d.startup_id) from public.onboarding_documents d where d.status = 'pending')
      + (select count(*) from public.requests r where r.status = 'pending' and r.type = 'profile_change' and r.startup_id is not null) end,
    'mentor_approvals', case when public.can_review() then
      (select count(*) from public.requests r
       where r.status = 'pending' and (r.type = 'mentor_onboarding' or (r.type = 'profile_change' and r.mentor_id is not null))) end,
    'users', case when public.can_review() then
      (select count(*) from public.requests r
       where r.status = 'pending' and (r.type in ('mentor_onboarding', 'association') or (r.type = 'profile_change' and r.mentor_id is not null))) end
  );
end;
$$;


-- ---------------------------------------------------------------------------
-- 2. Dashboard (SA-11). Alerts are for the Super Admin, who is the one able to fix them.
-- ---------------------------------------------------------------------------
create function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_counts jsonb := public.admin_shell_counts();   -- also refuses anyone outside the team
begin
  return jsonb_build_object(
    'counts', v_counts,
    'link_missing', case when public.is_super_admin() then coalesce((
      select jsonb_agg(jsonb_build_object('request_id', x.source_request_id, 'startup', x.name, 'topic', x.topic) order by x.starts_at)
      from (select s.source_request_id, s.topic, s.starts_at, st.name
            from public.sessions s
            join public.mentor_assignments a on a.id = s.assignment_id
            join public.startups st on st.id = a.startup_id
            where s.status = 'scheduled' and s.meeting_link is null and s.source_request_id is not null
              and s.starts_at between now() and now() + interval '24 hours'
            order by s.starts_at limit 10) x), '[]'::jsonb) else '[]'::jsonb end,
    'emails_failed', case when public.is_super_admin() then
      (select count(*) from public.email_log e where e.status = 'failed' and e.at > now() - interval '24 hours') else 0 end,
    -- Status counts of the default cohort.
    'by_status', coalesce((
      select jsonb_object_agg(x.status, x.n)
      from (select a.status, count(*) as n from public.applications a
            join public.cohorts c on c.id = a.cohort_id and c.is_default group by a.status) x), '{}'::jsonb),
    'cohorts', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'is_default', c.is_default, 'disabled', c.status = 'disabled',
               'applications', (select count(*) from public.applications a where a.cohort_id = c.id))
             order by c.is_default desc, c.status = 'disabled', c.start_date desc)
      from public.cohorts c), '[]'::jsonb),
    -- The five fullest active mentors.
    'mentors', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.full_name, 'assigned', x.assigned, 'capacity', x.capacity)
                       order by x.assigned::numeric / x.capacity desc, x.full_name)
      from (select m.id, p.full_name, m.capacity,
                   (select count(*) from public.mentor_assignments a where a.mentor_id = m.id and a.status <> 'ended') as assigned
            from public.mentors m join public.profiles p on p.id = m.profile_id
            where m.status = 'active'
            order by (select count(*) from public.mentor_assignments a where a.mentor_id = m.id and a.status <> 'ended')::numeric / m.capacity desc, p.full_name limit 5) x), '[]'::jsonb)
  );
end;
$$;


-- ---------------------------------------------------------------------------
-- 3. Cohorts (SA-12). Super Admin only.
-- ---------------------------------------------------------------------------
create function public.admin_list_cohorts()
returns table (id uuid, name text, start_date date, end_date date, seats integer, status text, is_default boolean, applications bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_super_admin();
  return query
    select c.id, c.name, c.start_date, c.end_date, c.seats, c.status, c.is_default,
           (select count(*) from public.applications a where a.cohort_id = c.id)
    from public.cohorts c
    order by c.is_default desc, c.status = 'disabled', c.start_date desc;
end;
$$;

-- Create (p_id NULL) or edit. The table's own checks refuse bad dates, seats and names.
create function public.admin_save_cohort(p_id uuid, p_name text, p_start date, p_end date, p_seats integer, p_is_default boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(p_name);
  v_row  public.cohorts;
begin
  perform public.require_super_admin();
  if p_id is not null then
    select * into v_row from public.cohorts c where c.id = p_id for update;
    if v_row.id is null then return 'not_found'; end if;
    if p_is_default and v_row.status = 'disabled' then return 'disabled_cannot_be_default'; end if;
  end if;
  if exists (select 1 from public.cohorts c where lower(c.name) = lower(v_name) and c.id is distinct from p_id) then
    return 'name_taken';
  end if;

  -- Clear the old default first: at most one row may be the default.
  if p_is_default then
    update public.cohorts c set is_default = false where c.is_default and c.id is distinct from p_id;
  end if;
  if p_id is null then
    insert into public.cohorts (name, start_date, end_date, seats, is_default, created_by)
    values (v_name, p_start, p_end, p_seats, coalesce(p_is_default, false), (select auth.uid()))
    returning * into v_row;
  else
    update public.cohorts c
    set name = v_name, start_date = p_start, end_date = p_end, seats = p_seats, is_default = coalesce(p_is_default, false)
    where c.id = p_id returning * into v_row;
  end if;
  perform public.write_audit(case when p_id is null then 'cohort.created' else 'cohort.edited' end, 'cohorts', v_row.id::text,
    jsonb_build_object('summary', v_row.name || ' · ' || v_row.seats || ' seats' || case when v_row.is_default then ' · default' else '' end));
  return 'ok';
exception when unique_violation then
  return 'name_taken';   -- two people saved the same name at the same moment
end;
$$;

create function public.admin_set_cohort_default(p_id uuid, p_on boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.cohorts;
begin
  perform public.require_super_admin();
  select * into v_row from public.cohorts c where c.id = p_id for update;
  if v_row.id is null then return 'not_found'; end if;
  if p_on and v_row.status = 'disabled' then return 'disabled_cannot_be_default'; end if;
  if p_on then
    update public.cohorts c set is_default = false where c.is_default and c.id <> p_id;
  end if;
  update public.cohorts c set is_default = p_on where c.id = p_id;
  perform public.write_audit(case when p_on then 'cohort.default_set' else 'cohort.default_cleared' end, 'cohorts', p_id::text,
    jsonb_build_object('summary', v_row.name));
  return 'ok';
end;
$$;

-- Disabling also clears the default tag. Applications already in the cohort go on.
create function public.admin_set_cohort_status(p_id uuid, p_status text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  perform public.require_super_admin();
  update public.cohorts c set status = p_status, is_default = c.is_default and p_status = 'open'
  where c.id = p_id returning c.name into v_name;
  if v_name is null then return 'not_found'; end if;
  perform public.write_audit(case when p_status = 'open' then 'cohort.enabled' else 'cohort.disabled' end, 'cohorts', p_id::text,
    jsonb_build_object('summary', v_name));
  return 'ok';
end;
$$;


-- ---------------------------------------------------------------------------
-- 4. Team and roles (SA-19). Super Admin only. The login account itself is created by the
--    server (service role); these functions save who it is, the invitation and the audit row.
-- ---------------------------------------------------------------------------
create function public.admin_list_team()
returns table (id uuid, full_name text, email text, role public.app_role, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_super_admin();
  return query
    select p.id, p.full_name, p.email, p.role,
           case when p.status = 'suspended' then 'deactivated'
                when exists (select 1 from public.invitations i
                             where i.kind = 'admin_team' and lower(i.email) = lower(p.email) and i.used_at is null and i.revoked_at is null) then 'invited'
                else 'active' end
    from public.profiles p
    where p.role in ('super_admin', 'reviewer', 'viewer')
    order by p.role <> 'super_admin', p.full_name;
end;
$$;

-- Saves a new team member and the invitation (48 hours). Only the token's hash is stored.
create function public.admin_add_team_member(p_user_id uuid, p_full_name text, p_email text, p_role public.app_role, p_token_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_super_admin();
  if p_role is null or p_role not in ('super_admin', 'reviewer', 'viewer') then
    raise exception 'bad_role';
  end if;
  insert into public.profiles (id, role, full_name, email) values (p_user_id, p_role, btrim(p_full_name), lower(btrim(p_email)));
  insert into public.invitations (kind, email, admin_role, token_hash, invited_by, expires_at)
  values ('admin_team', lower(btrim(p_email)), p_role, p_token_hash, (select auth.uid()), now() + interval '48 hours');
  insert into public.credential_events (user_id, actor_id, event) values (p_user_id, (select auth.uid()), 'invite_sent');
  perform public.write_audit('team.invited', 'profiles', p_user_id::text,
    jsonb_build_object('summary', btrim(p_full_name) || ' as ' || replace(p_role::text, '_', ' ')));
end;
$$;

-- New link for a person who has not accepted yet; the old link stops working. Returns who to email.
create function public.admin_renew_team_invitation(p_member_id uuid, p_token_hash text)
returns table (email text, full_name text, role public.app_role)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.profiles;
begin
  perform public.require_super_admin();
  select * into v from public.profiles p where p.id = p_member_id and p.role in ('super_admin', 'reviewer', 'viewer') and p.status = 'active';
  if v.id is null then raise exception 'not_found'; end if;
  update public.invitations i set revoked_at = now()
  where i.kind = 'admin_team' and lower(i.email) = lower(v.email) and i.used_at is null and i.revoked_at is null;
  if not found then raise exception 'not_invited'; end if;
  insert into public.invitations (kind, email, admin_role, token_hash, invited_by, expires_at)
  values ('admin_team', lower(v.email), v.role, p_token_hash, (select auth.uid()), now() + interval '48 hours');
  insert into public.credential_events (user_id, actor_id, event) values (v.id, (select auth.uid()), 'invite_sent');
  perform public.write_audit('team.invitation_resent', 'profiles', v.id::text, jsonb_build_object('summary', v.full_name));
  return query select v.email, v.full_name, v.role;
end;
$$;

-- Shared rule: nobody changes their own access, and one active Super Admin must always be left.
-- The advisory lock makes two such changes wait for each other, so both cannot remove "the other one".
create function public.check_team_change(p_member_id uuid, p_keeps_super_admin boolean)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.profiles;
begin
  perform public.require_super_admin();
  perform pg_advisory_xact_lock(hashtext('aeco.team_change'));
  select * into v from public.profiles p where p.id = p_member_id and p.role in ('super_admin', 'reviewer', 'viewer') for update;
  if v.id is null then raise exception 'not_found'; end if;
  if v.id = (select auth.uid()) then raise exception 'cannot_change_self'; end if;
  if v.role = 'super_admin' and not p_keeps_super_admin and not exists (
    select 1 from public.profiles p where p.role = 'super_admin' and p.status = 'active' and p.id <> v.id) then
    raise exception 'last_super_admin';
  end if;
  return v;
end;
$$;

create function public.admin_change_role(p_member_id uuid, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.profiles;
begin
  if p_role is null or p_role not in ('super_admin', 'reviewer', 'viewer') then raise exception 'bad_role'; end if;
  v := public.check_team_change(p_member_id, p_role = 'super_admin');
  if v.role = p_role then return; end if;
  update public.profiles set role = p_role where id = v.id;
  -- An open invitation shows the role the person will get.
  update public.invitations i set admin_role = p_role
  where i.kind = 'admin_team' and lower(i.email) = lower(v.email) and i.used_at is null and i.revoked_at is null;
  perform public.write_audit('team.role_changed', 'profiles', v.id::text,
    jsonb_build_object('summary', v.full_name || ': ' || replace(v.role::text, '_', ' ') || ' → ' || replace(p_role::text, '_', ' ')));
end;
$$;

create function public.admin_set_member_status(p_member_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.profiles;
begin
  v := public.check_team_change(p_member_id, p_active);
  update public.profiles set status = case when p_active then 'active' else 'suspended' end where id = v.id;
  -- Deactivated: every open panel session ends now.
  if not p_active then
    delete from public.admin_sessions where user_id = v.id;
  end if;
  perform public.write_audit(case when p_active then 'team.activated' else 'team.deactivated' end, 'profiles', v.id::text,
    jsonb_build_object('summary', v.full_name));
end;
$$;


-- ---------------------------------------------------------------------------
-- 5. Audit log (SA-19). Super Admin only. Filtered and paged here, newest first.
-- ---------------------------------------------------------------------------
create function public.admin_audit_log(p_person uuid, p_action text, p_since timestamptz, p_page integer, p_size integer)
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
    'total', (select count(*) from public.audit_log l
              where l.at >= p_since and (p_person is null or l.actor_id = p_person) and (p_action is null or l.action = p_action)),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'at', x.at, 'actor', x.full_name, 'action', x.action, 'entity', x.entity,
                                          'summary', x.details ->> 'summary', 'reason', x.details ->> 'reason') order by x.at desc, x.id desc)
      from (select l.*, p.full_name from public.audit_log l left join public.profiles p on p.id = l.actor_id
            where l.at >= p_since and (p_person is null or l.actor_id = p_person) and (p_action is null or l.action = p_action)
            order by l.at desc, l.id desc
            limit v_size offset (greatest(p_page, 1) - 1) * v_size) x), '[]'::jsonb),
    -- Choices for the two filters: the AmpliNxt team, and every action in the log.
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name) order by p.full_name)
                        from public.profiles p where p.role in ('super_admin', 'reviewer', 'viewer')), '[]'::jsonb),
    'actions', coalesce((select jsonb_agg(x.action order by x.action) from (select distinct l.action from public.audit_log l) x), '[]'::jsonb)
  );
end;
$$;


-- ---------------------------------------------------------------------------
-- 6. Who may call: signed-in people (each function then checks the role). Never `anon`.
-- ---------------------------------------------------------------------------
revoke all on function public.check_team_change(uuid, boolean) from public, anon, authenticated;
do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_shell_counts()', 'admin_dashboard()', 'admin_list_cohorts()',
    'admin_save_cohort(uuid, text, date, date, integer, boolean)', 'admin_set_cohort_default(uuid, boolean)',
    'admin_set_cohort_status(uuid, text)', 'admin_list_team()',
    'admin_add_team_member(uuid, text, text, public.app_role, text)', 'admin_renew_team_invitation(uuid, text)',
    'admin_change_role(uuid, public.app_role)', 'admin_set_member_status(uuid, boolean)',
    'admin_audit_log(uuid, text, timestamptz, integer, integer)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
