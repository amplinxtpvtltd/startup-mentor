-- ============================================================================
-- supabase/seed/dev_demo_users.sql
--
-- PROTOTYPE ONLY – remove before release
--
-- Demo accounts for the REVIEW / DEV database only, so the team can log in and click
-- through the portal. NEVER run this on production.
--
-- It lives in supabase/seed/ (not supabase/migrations/) on purpose: it is not part of the
-- schema. The GitLab job `seed_demo` runs it when this file changes on main.
-- If you change the demo data here, change it in dev_demo_users_studio.sql too.
--
-- What it creates (all names are fictional, emails use example.com):
--   1. Startup login  demo.startup@example.com  -> "Demo ConTech Labs", ONBOARDED
--      (application selected, both onboarding documents verified).
--   2. Mentor login   demo.mentor@example.com   -> "Kavita Rao", active mentor.
--   3. The mentor is connected to the startup, with one mentoring session in 2 days.
--   4. One bell notification for the startup.
--
-- Running it again resets the demo: the two demo accounts (and everything linked to them)
-- are deleted first, then created fresh. No other account is touched.
--
-- The password is NOT in this file. Pass it when running (min. 12 characters):
--   read -rs DEMO_PW        # type the password, it is not shown or saved in history
--   sudo docker exec -i supabase-db psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 \
--     -v demo_password="$DEMO_PW" < dev_demo_users.sql
--   unset DEMO_PW
-- ============================================================================

-- Stop at once if the password was not passed.
\if :{?demo_password}
\else
  do $$ begin raise exception 'Pass the password: -v demo_password=...'; end $$;
\endif

-- Everything below succeeds together or not at all.
begin;

-- Hand the password to the block below for this transaction only (psql variables are not
-- read inside $$ blocks). It is never stored in a table in plain text.
-- "\g /dev/null" throws the result away: set_config returns the value, so without it the
-- password would be printed on the screen or in the pipeline log.
select set_config('demo.password', :'demo_password', true) \g /dev/null

do $$
declare
  -- Fixed demo details. Change here if needed.
  c_startup_email constant text := 'demo.startup@example.com';
  c_mentor_email  constant text := 'demo.mentor@example.com';
  c_cohort_name   constant text := 'Demo cohort (dev)';

  v_password   text := current_setting('demo.password');
  v_startup_uid uuid := gen_random_uuid();   -- auth user id = profile id
  v_mentor_uid  uuid := gen_random_uuid();
  v_cohort_id   uuid;
  v_startup_id  uuid;
  v_mentor_id   uuid;
  v_assignment  uuid;
begin
  if char_length(v_password) < 12 then
    raise exception 'demo_password must be at least 12 characters';
  end if;

  -- -------------------------------------------------------------------------
  -- 0. Reset: remove the old demo accounts. Deleting the auth user removes the
  --    profile, startup, mentor, assignments, sessions and notifications too
  --    (all linked with ON DELETE CASCADE). Then remove the demo cohort.
  -- -------------------------------------------------------------------------
  delete from auth.users where email in (c_startup_email, c_mentor_email);
  delete from public.cohorts where name = c_cohort_name;

  -- -------------------------------------------------------------------------
  -- 1. Login accounts (Supabase Auth). Email already confirmed, password hashed
  --    with bcrypt. Token columns are '' (not NULL) because the Auth server
  --    cannot read NULL there.
  -- -------------------------------------------------------------------------
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  )
  values
    ('00000000-0000-0000-0000-000000000000', v_startup_uid, 'authenticated', 'authenticated',
     c_startup_email, extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
     '{"provider": "email", "providers": ["email"]}', '{}', now() - interval '60 days', now(),
     '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', v_mentor_uid, 'authenticated', 'authenticated',
     c_mentor_email, extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
     '{"provider": "email", "providers": ["email"]}', '{}', now() - interval '90 days', now(),
     '', '', '', '');

  -- Each email login also needs an identity row, or the Auth server refuses the login.
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values
    (gen_random_uuid(), v_startup_uid, v_startup_uid::text, 'email',
     jsonb_build_object('sub', v_startup_uid::text, 'email', c_startup_email, 'email_verified', true), now(), now(), now()),
    (gen_random_uuid(), v_mentor_uid, v_mentor_uid::text, 'email',
     jsonb_build_object('sub', v_mentor_uid::text, 'email', c_mentor_email, 'email_verified', true), now(), now(), now());

  -- -------------------------------------------------------------------------
  -- 2. Profiles: the role decides which portal each account may open.
  -- -------------------------------------------------------------------------
  insert into public.profiles (id, role, full_name, email, phone, created_at)
  values
    (v_startup_uid, 'startup', 'Rohan Mehta', c_startup_email, '+919876543210', now() - interval '60 days'),
    (v_mentor_uid,  'mentor',  'Kavita Rao',  c_mentor_email,  '+919876543211', now() - interval '90 days');

  -- -------------------------------------------------------------------------
  -- 3. A cohort for the demo application (not the default cohort, so real
  --    registrations are not affected).
  -- -------------------------------------------------------------------------
  insert into public.cohorts (name, start_date, end_date, seats, status, is_default)
  values (c_cohort_name, current_date - 90, current_date + 90, 20, 'open', false)
  returning id into v_cohort_id;

  -- -------------------------------------------------------------------------
  -- 4. The startup, already submitted (every answer the "submitted" check needs is set).
  -- -------------------------------------------------------------------------
  insert into public.startups (
    owner_id, cohort_id, access_state, ref_id, last_step,
    name, founded_year, hq_city, hq_state, website, team_size,
    category, domains, stage, funding,
    problem, solution, customer, business_model, traction,
    contact_founder_pos, consent_share, consent_investors, consent_comms, consent_at,
    submitted_at, onboarding_celebrated_at, created_at
  )
  values (
    v_startup_uid, v_cohort_id, 'SUBMITTED', 'AECO-DEMO-00001', 7,
    'Demo ConTech Labs', '2023', 'Pune', 'Maharashtra', 'https://demo-contech.example.com', '6-10',
    'safety-field', array['ai-site-inspection', 'iot-sensors'], 'mvp', 'angel-preseed',
    'Site supervisors find safety issues late because daily checks are done on paper.',
    'A phone app and low-cost sensors that flag unsafe zones on site in real time.',
    'Mid-size building contractors with 5 to 50 active sites.',
    'Monthly subscription per active site.',
    'Pilots running on 3 demo sites.',
    0, true, true, true, now() - interval '50 days',
    now() - interval '50 days', now() - interval '10 days', now() - interval '60 days'
  )
  returning id into v_startup_id;

  -- The founder (account holder). Email and phone are kept for AmpliNxt only.
  insert into public.startup_team (startup_id, kind, position, name, role, email, phone, is_account_holder)
  values (v_startup_id, 'founder', 0, 'Rohan Mehta', 'Founder & CEO', c_startup_email, '9876543210', true);

  -- Application, decided "selected" and onboarded. The trigger on this table writes the
  -- timeline row and moves the startup's access state to ONBOARDED.
  insert into public.applications (startup_id, cohort_id, status, decision, decided_at, submitted_at)
  values (v_startup_id, v_cohort_id, 'onboarded', 'selected', now() - interval '20 days', now() - interval '50 days');

  -- Both onboarding documents, verified. The paths are placeholders: no real file is stored.
  insert into public.onboarding_documents
    (startup_id, kind, storage_path, file_name, size_bytes, status, scan_status, submitted_at, verified_at, uploaded_at)
  values
    (v_startup_id, 'agreement', v_startup_uid::text || '/demo-agreement.pdf', 'Signed Program Agreement.pdf', 860000,
     'verified', 'clean', now() - interval '15 days', now() - interval '10 days', now() - interval '15 days'),
    (v_startup_id, 'terms', v_startup_uid::text || '/demo-terms.pdf', 'Signed Terms and Conditions.pdf', 540000,
     'verified', 'clean', now() - interval '15 days', now() - interval '10 days', now() - interval '15 days');

  -- -------------------------------------------------------------------------
  -- 5. The mentor: active, with a complete profile (the "profile complete" check
  --    on the mentors table needs city, state, designation, organisation,
  --    experience, a 100-600 character bio and at least 3 skills).
  -- -------------------------------------------------------------------------
  insert into public.mentors (
    profile_id, status, added_by, city, state, designation, organisation, experience, bio,
    domains, skills, stages, engagement_model, hours_per_month, capacity,
    available_days, available_from, available_to, submitted_at, decided_at, term_start, term_end
  )
  values (
    v_mentor_uid, 'active', 'admin', 'Mumbai', 'Maharashtra', 'Director', 'Precast Solutions', '15-20',
    'Kavita has spent 16 years running precast and modular projects. She helps founders plan site pilots, '
      || 'price their product for contractors and prepare for their first enterprise contracts.',
    array['modular-prefab', 'ai-site-inspection'],
    array['Pilot planning', 'Pricing', 'Contract review', 'Go-to-market'],
    array['mvp', 'early-revenue'],
    'pro-bono', 4, 3,
    array['tue', 'thu'], '10:00', '13:00', now() - interval '80 days', now() - interval '75 days',
    current_date - 75, current_date + 290
  )
  returning id into v_mentor_id;

  -- -------------------------------------------------------------------------
  -- 6. Connect the mentor to the startup, and book one session in 2 days.
  --    The meeting link shows to the startup only from 15 minutes before the start.
  -- -------------------------------------------------------------------------
  insert into public.mentor_assignments (mentor_id, startup_id, status, goal, focus, assigned_at)
  values (v_mentor_id, v_startup_id, 'active', 'Plan the first paid site pilot',
          array['Pilot planning', 'Pricing'], now() - interval '7 days')
  returning id into v_assignment;

  insert into public.sessions (assignment_id, topic, starts_at, duration_minutes, meeting_link, status)
  values (v_assignment, 'Pilot pricing review', date_trunc('hour', now()) + interval '2 days', 60,
          'https://meet.example.com/demo-session', 'scheduled');

  -- -------------------------------------------------------------------------
  -- 7. One bell notification for the startup.
  -- -------------------------------------------------------------------------
  insert into public.notifications (user_id, category, icon, title, body, href)
  values (v_startup_uid, 'mentoring', 'person_check', 'Mentor connected',
          'Kavita Rao is now your mentor. Your first session is booked.', '/startup/mentors');

  raise notice 'Demo ready: % (startup) and % (mentor).', c_startup_email, c_mentor_email;
end;
$$;

commit;
