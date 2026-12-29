-- ============================================================================
-- supabase/seed/dev_demo_users_studio.sql
--
-- PROTOTYPE ONLY – remove before release
--
-- Same demo data as dev_demo_users.sql, written for the Supabase Studio SQL editor
-- (Studio cannot run psql commands such as \if). REVIEW / DEV database only, NEVER production.
-- If you change the demo data here, change it in dev_demo_users.sql too.
--
-- What it creates (fictional names, example.com emails):
--   Startup login  demo.startup@example.com  -> "Demo ConTech Labs", ONBOARDED
--   Mentor login   demo.mentor@example.com   -> "Kavita Rao", active, connected to the startup
--   One mentoring session in 2 days, and one bell notification.
--
-- How to run:
--   1. Paste this whole file into Studio > SQL Editor.
--   2. Type a password on the v_password line below.
--   3. Run. Studio warns about a "destructive" query because of the two DELETE lines:
--      they remove only the old demo accounts and the demo cohort.
--   4. The result should show 2 rows. Then delete the query in Studio, because Studio
--      may save the text, including the password.
--
-- Running it again resets the demo. The block runs completely or not at all.
-- To remove the demo:
--   delete from auth.users where email in ('demo.startup@example.com', 'demo.mentor@example.com');
--   delete from public.cohorts where name = 'Demo cohort (dev)';
-- ============================================================================

do $$
declare
  -- >>> TYPE THE PASSWORD HERE (12+ characters, not one you use elsewhere, no ' sign) <<<
  -- Never save this file with a real password in it.
  v_password text := 'CHANGE_ME';

  -- Fixed demo details. Change here if needed.
  c_startup_email constant text := 'demo.startup@example.com';
  c_mentor_email  constant text := 'demo.mentor@example.com';
  c_cohort_name   constant text := 'Demo cohort (dev)';

  v_startup_uid uuid := gen_random_uuid();   -- auth user id = profile id
  v_mentor_uid  uuid := gen_random_uuid();
  v_cohort_id   uuid;
  v_startup_id  uuid;
  v_mentor_id   uuid;
  v_assignment  uuid;
begin
  -- Stop if the password line was not edited, or is too short.
  if v_password = 'CHANGE_ME' or char_length(v_password) < 12 then
    raise exception 'Edit the v_password line first: use at least 12 characters.';
  end if;

  -- Stop with a clear message if the migrations have not run on this database.
  if to_regclass('public.mentor_assignments') is null
     or to_regclass('public.onboarding_documents') is null then
    raise exception 'Tables are missing: run the migrations (up to 20261228100400) first.';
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

-- Check: 2 rows. The startup must show ONBOARDED and the mentor must show active.
select p.email, p.role, coalesce(s.access_state, m.status) as state
from public.profiles p
left join public.startups s on s.owner_id = p.id
left join public.mentors  m on m.profile_id = p.id
where p.email in ('demo.startup@example.com', 'demo.mentor@example.com')
order by p.role;
