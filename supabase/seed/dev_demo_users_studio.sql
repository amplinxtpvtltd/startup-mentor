-- PROTOTYPE ONLY – remove before release. REVIEW / DEV database only, NEVER production.
-- Demo startup + demo mentor logins, for the Supabase Studio SQL editor.
-- Same demo data as dev_demo_users.sql: change both together.
-- Nothing to edit: paste, Run, then copy the password from the result (shown once).
-- Running it again resets the demo accounts and makes a new password.
do $$
declare
  -- Random 24-character password. Only its hash is stored in the database.
  v_password    text := encode(extensions.gen_random_bytes(12), 'hex');
  c_startup     constant text := 'demo.startup@example.com';
  c_mentor      constant text := 'demo.mentor@example.com';
  c_cohort      constant text := 'Demo cohort (dev)';
  v_startup_uid uuid := gen_random_uuid();
  v_mentor_uid  uuid := gen_random_uuid();
  v_cohort_id   uuid;
  v_startup_id  uuid;
  v_mentor_id   uuid;
  v_assignment  uuid;
begin
  -- Keep the password for the result at the end (this run only).
  perform set_config('demo.password', v_password, true);

  -- 0. Reset: remove only the old demo accounts (linked rows go too) and the demo cohort.
  delete from auth.users where email in (c_startup, c_mentor);
  delete from public.cohorts where name = c_cohort;

  -- 1. Login accounts, email already confirmed. Token columns must be '' (not NULL).
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
         extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
         '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', ''
  from (values (v_startup_uid, c_startup), (v_mentor_uid, c_mentor)) as u(id, email);

  -- Each email login also needs an identity row.
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), u.id, u.id::text, 'email',
         jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now(), now()
  from (values (v_startup_uid, c_startup), (v_mentor_uid, c_mentor)) as u(id, email);

  -- 2. Profiles: the role decides which portal opens.
  insert into public.profiles (id, role, full_name, email, phone, created_at) values
    (v_startup_uid, 'startup', 'Rohan Mehta', c_startup, '+919876543210', now() - interval '60 days'),
    (v_mentor_uid,  'mentor',  'Kavita Rao',  c_mentor,  '+919876543211', now() - interval '90 days');

  -- 3. Demo cohort (not the default one, so real registrations are not affected).
  insert into public.cohorts (name, start_date, end_date, seats, status, is_default)
  values (c_cohort, current_date - 90, current_date + 90, 20, 'open', false)
  returning id into v_cohort_id;

  -- 4. Startup, founder, application and onboarding documents.
  insert into public.startups (
    owner_id, cohort_id, access_state, ref_id, last_step, name, founded_year, hq_city, hq_state,
    website, team_size, category, domains, stage, funding, problem, solution, customer,
    business_model, traction, contact_founder_pos, consent_share, consent_investors, consent_comms,
    consent_at, submitted_at, onboarding_celebrated_at, created_at)
  values (
    v_startup_uid, v_cohort_id, 'SUBMITTED', 'AECO-DEMO-00001', 7, 'Demo ConTech Labs', '2023', 'Pune', 'Maharashtra',
    'https://demo-contech.example.com', '6-10', 'safety-field', array['ai-site-inspection', 'iot-sensors'], 'mvp', 'angel-preseed',
    'Site supervisors find safety issues late because daily checks are done on paper.',
    'A phone app and low-cost sensors that flag unsafe zones on site in real time.',
    'Mid-size building contractors with 5 to 50 active sites.',
    'Monthly subscription per active site.', 'Pilots running on 3 demo sites.',
    0, true, true, true, now() - interval '50 days', now() - interval '50 days',
    now() - interval '10 days', now() - interval '60 days')
  returning id into v_startup_id;

  insert into public.startup_team (startup_id, kind, position, name, role, email, phone, is_account_holder)
  values (v_startup_id, 'founder', 0, 'Rohan Mehta', 'Founder & CEO', c_startup, '9876543210', true);

  -- A trigger on this table moves the startup to ONBOARDED.
  insert into public.applications (startup_id, cohort_id, status, decision, decided_at, submitted_at)
  values (v_startup_id, v_cohort_id, 'onboarded', 'selected', now() - interval '20 days', now() - interval '50 days');

  -- Placeholder paths: no real file is stored.
  insert into public.onboarding_documents (
    startup_id, kind, storage_path, file_name, size_bytes, status, scan_status, submitted_at, verified_at, uploaded_at)
  values
    (v_startup_id, 'agreement', v_startup_uid::text || '/demo-agreement.pdf', 'Signed Program Agreement.pdf', 860000,
     'verified', 'clean', now() - interval '15 days', now() - interval '10 days', now() - interval '15 days'),
    (v_startup_id, 'terms', v_startup_uid::text || '/demo-terms.pdf', 'Signed Terms and Conditions.pdf', 540000,
     'verified', 'clean', now() - interval '15 days', now() - interval '10 days', now() - interval '15 days');

  -- 5. Active mentor with a complete profile.
  insert into public.mentors (
    profile_id, status, added_by, city, state, designation, organisation, experience, bio,
    domains, skills, stages, engagement_model, hours_per_month, capacity,
    available_days, available_from, available_to, submitted_at, decided_at, term_start, term_end)
  values (
    v_mentor_uid, 'active', 'admin', 'Mumbai', 'Maharashtra', 'Director', 'Precast Solutions', '15-20',
    'Kavita has spent 16 years running precast and modular projects, and helps founders plan site pilots, price their product for contractors and prepare for their first enterprise contracts.',
    array['modular-prefab', 'ai-site-inspection'],
    array['Pilot planning', 'Pricing', 'Contract review', 'Go-to-market'],
    array['mvp', 'early-revenue'], 'pro-bono', 4, 3, array['tue', 'thu'], '10:00', '13:00',
    now() - interval '80 days', now() - interval '75 days', current_date - 75, current_date + 290)
  returning id into v_mentor_id;

  -- 6. Connect them, with one session in 2 days and one bell notification.
  insert into public.mentor_assignments (mentor_id, startup_id, status, goal, focus, assigned_at)
  values (v_mentor_id, v_startup_id, 'active', 'Plan the first paid site pilot',
          array['Pilot planning', 'Pricing'], now() - interval '7 days')
  returning id into v_assignment;

  insert into public.sessions (assignment_id, topic, starts_at, duration_minutes, meeting_link, status)
  values (v_assignment, 'Pilot pricing review', date_trunc('hour', now()) + interval '2 days', 60,
          'https://meet.example.com/demo-session', 'scheduled');

  insert into public.notifications (user_id, category, icon, title, body, href)
  values (v_startup_uid, 'mentoring', 'person_check', 'Mentor connected',
          'Kavita Rao is now your mentor. Your first session is booked.', '/startup/mentors');
end;
$$;

-- Result: 2 rows with the login email, the state and the password (same for both logins).
select p.email, coalesce(s.access_state, m.status) as state, current_setting('demo.password', true) as password
from public.profiles p
left join public.startups s on s.owner_id = p.id
left join public.mentors m on m.profile_id = p.id
where p.email in ('demo.startup@example.com', 'demo.mentor@example.com')
order by p.role;
