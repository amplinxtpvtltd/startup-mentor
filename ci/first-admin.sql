-- ============================================================================
-- Creates the FIRST Super Admin, once. Run by the deploy_superadmin job when the
-- GitLab variable FIRST_ADMIN_EMAIL is set:  psql -v admin_email=... -f ci/first-admin.sql
--
-- No password is written anywhere: the person opens Superadmin, presses "Forgot
-- password" and sets their own through the emailed link. Nothing happens when a
-- Super Admin already exists, or when the address already has an account.
-- ============================================================================
select set_config('aeco.first_admin', lower(btrim(:'admin_email')), false) as first_admin \gset

do $$
declare
  v_email text := current_setting('aeco.first_admin');
  v_id    uuid := gen_random_uuid();
begin
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or char_length(v_email) > 254 then
    raise exception 'FIRST_ADMIN_EMAIL is not an email address';
  end if;
  if exists (select 1 from public.profiles p where p.role = 'super_admin') then
    raise notice 'A Super Admin already exists - nothing to do';
    return;
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise notice 'This address already has an account (a portal login?) - use another address';
    return;
  end if;

  -- Token columns are '' (not NULL) because the Auth server cannot read NULL there.
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, '', now(),
    '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, 'email',
          jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), now(), now(), now());
  insert into public.profiles (id, role, full_name, email) values (v_id, 'super_admin', 'Super Admin', v_email);
  perform public.write_audit('team.first_admin_created', 'profiles', v_id::text, '{"summary": "First Super Admin, created by the pipeline"}'::jsonb);
  raise notice 'First Super Admin created';
end;
$$;
