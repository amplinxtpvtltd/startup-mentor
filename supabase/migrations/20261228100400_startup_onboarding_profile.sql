-- ============================================================================
-- 20261228100400_startup_onboarding_profile.sql
--
-- Startup onboarding and profile edits (Startup PRD S-11 and S-17). It creates:
--   onboarding_templates   the blank Program Agreement / Terms & Conditions (versioned)
--   onboarding_documents   the startup's signed copies and their check status
--   startups.onboarding_celebrated_at  (the one-time "You're onboarded" confetti)
--   functions: record_onboarding_document, submit_onboarding_documents,
--              mark_onboarding_celebrated, save_startup_profile, cancel_startup_profile_change.
--
-- Depends on: foundation, startup_registration, requests_mentoring (the `requests` table).
--
-- Not here (on purpose): verifying or rejecting onboarding documents, replacing templates and
-- approving / rejecting profile changes are `admin_*` functions of the Superadmin app
-- (production/superadmin/src/lib/applications/onboarding.ts and profileEdits.ts), added in a
-- later migration. Verifying both documents sets the application to 'onboarded', and the
-- trigger of the registration migration then moves the startup to ONBOARDED.
--
-- Rules: RLS on every table, revoke-then-grant, security definer + search_path = '',
-- the browser never writes tables directly. Errors are short codes the app translates.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. onboarding_templates: the blank documents a selected startup downloads, signs and stamps.
--    A replacement adds a new version (the old file is kept); startups always get the latest.
--    The file is in the private bucket `onboarding-docs` under `templates/`.
-- ---------------------------------------------------------------------------
create table public.onboarding_templates (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('agreement', 'terms')),
  version       integer not null check (version >= 1),
  storage_path  text not null check (storage_path like 'templates/%' and char_length(storage_path) <= 400),
  file_name     text not null check (char_length(file_name) between 1 and 120),
  scan_status   text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected')),
  created_by    uuid references public.profiles (id),
  created_at    timestamptz not null default now(),
  unique (kind, version)
);

alter table public.onboarding_templates enable row level security;
revoke all on table public.onboarding_templates from anon, authenticated;
grant select on table public.onboarding_templates to authenticated;

-- Selected and onboarded startups read the template list (the download itself is a signed link).
create policy onboarding_templates_select_startup on public.onboarding_templates
  for select to authenticated
  using ((select public.my_startup_state()) in ('SELECTED', 'ONBOARDED'));

create policy onboarding_templates_select_admin on public.onboarding_templates
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 2. onboarding_documents: the two signed copies of one startup (Startup PRD S-11).
--      uploaded  a file is there, not yet sent to AmpliNxt
--      pending   sent; AmpliNxt is checking it
--      verified  accepted by AmpliNxt
--      rejected  AmpliNxt asked for a re-upload (reason shown); the admin function clears the file
--    PDF only, 20 MB max. Served only after the virus scan marks it clean.
-- ---------------------------------------------------------------------------
create table public.onboarding_documents (
  id             uuid primary key default gen_random_uuid(),
  startup_id     uuid not null references public.startups (id) on delete cascade,
  kind           text not null check (kind in ('agreement', 'terms')),
  storage_path   text check (storage_path is null or char_length(storage_path) between 3 and 400),
  file_name      text check (file_name is null or char_length(file_name) between 1 and 120),
  size_bytes     integer check (size_bytes is null or size_bytes between 1 and 20971520),   -- 20 MB
  status         text not null default 'uploaded' check (status in ('uploaded', 'pending', 'verified', 'rejected')),
  scan_status    text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected')),
  reject_reason  text check (reject_reason is null or char_length(reject_reason) between 5 and 500),
  submitted_at   timestamptz,
  verified_by    uuid references public.profiles (id),
  verified_at    timestamptz,
  uploaded_at    timestamptz,
  updated_at     timestamptz not null default now(),
  unique (startup_id, kind),
  -- All three file fields together, or none (after a rejection clears the file).
  check ((storage_path is null) = (file_name is null) and (file_name is null) = (size_bytes is null)),
  -- Only a rejected document may be without a file; a rejection always has a reason.
  check (status = 'rejected' or storage_path is not null),
  check (status <> 'rejected' or reject_reason is not null)
);

create trigger onboarding_documents_set_updated_at
  before update on public.onboarding_documents
  for each row execute function public.set_updated_at();

alter table public.onboarding_documents enable row level security;
revoke all on table public.onboarding_documents from anon, authenticated;
grant select on table public.onboarding_documents to authenticated;

create policy onboarding_documents_select_own on public.onboarding_documents
  for select to authenticated
  using (startup_id = (select public.my_startup_id()));

create policy onboarding_documents_select_admin on public.onboarding_documents
  for select to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------------
-- 3. The one-time "You're onboarded" celebration (Startup PRD S-11).
--    The page shows the confetti when the startup is ONBOARDED and this is still NULL, then
--    calls mark_onboarding_celebrated() so it never plays again.
-- ---------------------------------------------------------------------------
alter table public.startups add column onboarding_celebrated_at timestamptz;


-- ---------------------------------------------------------------------------
-- 4. record_onboarding_document(kind, path, name, size): saves the metadata of a signed copy the
--    startup just uploaded to `onboarding-docs` (inside its own folder).
--    Only SELECTED startups; a document already sent or verified cannot be replaced, a rejected
--    one can (that is the re-upload).
-- ---------------------------------------------------------------------------
create function public.record_onboarding_document(p_kind text, p_path text, p_name text, p_size integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := (select auth.uid());
  v_startup_id uuid := public.my_startup_id();
  v_status     text;
begin
  if v_startup_id is null or public.my_startup_state() <> 'SELECTED' then
    raise exception 'not_selected';
  end if;
  if p_path is null or split_part(p_path, '/', 1) <> v_uid::text then
    raise exception 'invalid_path';
  end if;
  if p_name is null or p_name !~* '\.pdf$' then
    raise exception 'pdf_only';
  end if;

  select d.status into v_status
  from public.onboarding_documents d
  where d.startup_id = v_startup_id and d.kind = p_kind
  for update;

  if v_status in ('pending', 'verified') then
    raise exception 'not_replaceable';
  end if;

  insert into public.onboarding_documents (startup_id, kind, storage_path, file_name, size_bytes, status, uploaded_at)
  values (v_startup_id, p_kind, p_path, left(p_name, 120), p_size, 'uploaded', now())
  on conflict (startup_id, kind) do update
    set storage_path  = excluded.storage_path,
        file_name     = excluded.file_name,
        size_bytes    = excluded.size_bytes,
        status        = 'uploaded',
        scan_status   = 'pending',
        reject_reason = null,
        uploaded_at   = now();
end;
$$;

revoke all on function public.record_onboarding_document(text, text, text, integer) from public, anon;
grant execute on function public.record_onboarding_document(text, text, text, integer) to authenticated;


-- ---------------------------------------------------------------------------
-- 5. submit_onboarding_documents(): sends both signed copies to AmpliNxt (Startup PRD S-11).
--    Both must be uploaded (a fresh file, not waiting or rejected). Admins see the record in the
--    Superadmin "Onboarding" tab.
-- ---------------------------------------------------------------------------
create function public.submit_onboarding_documents()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_startup_id uuid := public.my_startup_id();
  v_ready      integer;
begin
  if v_startup_id is null or public.my_startup_state() <> 'SELECTED' then
    raise exception 'not_selected';
  end if;

  -- Lock both rows so a double click cannot submit twice.
  select count(*) into v_ready
  from (
    select 1 from public.onboarding_documents d
    where d.startup_id = v_startup_id and d.status = 'uploaded'
    for update
  ) ready;

  if v_ready < 2 then
    raise exception 'missing_documents';
  end if;

  update public.onboarding_documents d
  set status = 'pending', submitted_at = now()
  where d.startup_id = v_startup_id and d.status = 'uploaded';

  perform public.write_audit('onboarding.submitted', 'startups', v_startup_id::text, '{}'::jsonb);
end;
$$;

revoke all on function public.submit_onboarding_documents() from public, anon;
grant execute on function public.submit_onboarding_documents() to authenticated;


-- ---------------------------------------------------------------------------
-- 6. mark_onboarding_celebrated(): records that the confetti was shown (once only).
-- ---------------------------------------------------------------------------
create function public.mark_onboarding_celebrated()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.startups s
  set onboarding_celebrated_at = coalesce(s.onboarding_celebrated_at, now())
  where s.id = public.my_startup_id()
    and s.access_state = 'ONBOARDED';
end;
$$;

revoke all on function public.mark_onboarding_celebrated() from public, anon;
grant execute on function public.mark_onboarding_celebrated() to authenticated;


-- ---------------------------------------------------------------------------
-- 7. save_startup_profile(profile, new_docs): saves profile edits (Startup PRD S-17).
--
--    The DATABASE decides which fields are "key", never the browser:
--      minor (publish now): founded year, location, website, LinkedIn, domains, funding stage,
--                           team size, business profile, competitors, valuation, team, pitch deck
--      key (need approval): startup name, category, stage, company documents (COI, PAN, GST, DPIIT)
--    For each changed key field a `profile_change` request is created (an older open one for the
--    same field is replaced). The profile keeps the current value until AmpliNxt approves.
--
--    p_profile  = StartupProfile of src/lib/startup/profile.ts (camelCase keys).
--    p_new_docs = { "<docId>": { "path", "name", "size", "mime" } } for files picked in this edit.
--    Returns how many minor fields were published and how many requests were sent.
-- ---------------------------------------------------------------------------
create function public.save_startup_profile(p_profile jsonb, p_new_docs jsonb default '{}'::jsonb)
returns table (published integer, sent integer)
language plpgsql
security definer
set search_path = ''
as $$
-- The output names (published, sent) are not table columns used here; bare names are variables.
#variable_conflict use_variable
declare
  v_uid        uuid := (select auth.uid());
  v_startup    public.startups%rowtype;
  v_profile    public.profiles%rowtype;
  v_old        jsonb;
  v_new        jsonb;
  v_published  integer := 0;
  v_sent       integer := 0;
  v_founders   jsonb;
  v_members    jsonb;
  v_old_team   jsonb;
  v_new_team   jsonb;
  v_key        text;
  v_doc        jsonb;
  v_old_name   text;
  v_old_contacts jsonb;   -- founders' saved email/phone by position, kept when the team is re-saved
  i            integer;
begin
  if public.auth_role() is distinct from 'startup' then
    raise exception 'not_a_startup';
  end if;
  if p_profile is null or jsonb_typeof(p_profile) <> 'object'
     or p_new_docs is null or jsonb_typeof(p_new_docs) <> 'object' then
    raise exception 'invalid_profile';
  end if;

  select * into v_startup from public.startups s where s.owner_id = v_uid for update;
  if v_startup.id is null or v_startup.access_state = 'REGISTERING' then
    raise exception 'not_editable';
  end if;
  select * into v_profile from public.profiles p where p.id = v_uid;

  -- ---- Minor fields: compare old and new as JSON, count the differences, then save. ----
  v_old := jsonb_build_object(
    'foundedYear', v_startup.founded_year, 'hqCity', v_startup.hq_city, 'hqState', v_startup.hq_state,
    'website', v_startup.website, 'linkedin', v_startup.linkedin, 'domains', to_jsonb(v_startup.domains),
    'funding', v_startup.funding, 'teamSize', v_startup.team_size, 'problem', v_startup.problem,
    'solution', v_startup.solution, 'customer', v_startup.customer, 'model', v_startup.business_model,
    'traction', v_startup.traction, 'competitors', to_jsonb(v_startup.competitors),
    'valuation', v_startup.valuation_inr::text);
  v_new := jsonb_build_object(
    'foundedYear', nullif(trim(p_profile ->> 'foundedYear'), ''),
    'hqCity',      nullif(trim(p_profile ->> 'hqCity'), ''),
    'hqState',     nullif(trim(p_profile ->> 'hqState'), ''),
    'website',     nullif(trim(p_profile ->> 'website'), ''),
    'linkedin',    nullif(trim(p_profile ->> 'linkedin'), ''),
    'domains',     coalesce(p_profile -> 'domains', '[]'::jsonb),
    'funding',     nullif(trim(p_profile ->> 'funding'), ''),
    'teamSize',    nullif(trim(p_profile ->> 'teamSize'), ''),
    'problem',     nullif(trim(p_profile ->> 'problem'), ''),
    'solution',    nullif(trim(p_profile ->> 'solution'), ''),
    'customer',    nullif(trim(p_profile ->> 'customer'), ''),
    'model',       nullif(trim(p_profile ->> 'model'), ''),
    'traction',    nullif(trim(p_profile ->> 'traction'), ''),
    'competitors', coalesce(p_profile -> 'competitors', '[]'::jsonb),
    'valuation',   nullif(regexp_replace(coalesce(p_profile ->> 'valuation', ''), '[^0-9]', '', 'g'), ''));

  select count(*) into v_published
  from jsonb_each(v_new) n
  where n.value is distinct from v_old -> n.key;

  -- The column checks re-validate every value (lengths, https links, allowed keys).
  update public.startups s set
    founded_year   = v_new ->> 'foundedYear',
    hq_city        = v_new ->> 'hqCity',
    hq_state       = v_new ->> 'hqState',
    website        = v_new ->> 'website',
    linkedin       = v_new ->> 'linkedin',
    domains        = coalesce(array(select jsonb_array_elements_text(v_new -> 'domains')), '{}'),
    funding        = v_new ->> 'funding',
    team_size      = v_new ->> 'teamSize',
    problem        = v_new ->> 'problem',
    solution       = v_new ->> 'solution',
    customer       = v_new ->> 'customer',
    business_model = v_new ->> 'model',
    traction       = v_new ->> 'traction',
    competitors    = coalesce(array(select jsonb_array_elements_text(v_new -> 'competitors')), '{}'),
    valuation_inr  = (v_new ->> 'valuation')::numeric
  where s.id = v_startup.id;

  -- ---- Team (minor): replace founders and members when they changed. ----
  v_founders := coalesce(p_profile -> 'founders', '[]'::jsonb);
  v_members  := coalesce(p_profile -> 'members', '[]'::jsonb);
  if jsonb_typeof(v_founders) <> 'array' or jsonb_array_length(v_founders) not between 1 and 6
     or jsonb_typeof(v_members) <> 'array' or jsonb_array_length(v_members) > 10 then
    raise exception 'invalid_team';
  end if;

  select jsonb_build_object(
           'f', coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'role', t.role, 'linkedin', t.linkedin) order by t.position)
                         filter (where t.kind = 'founder'), '[]'::jsonb),
           'm', coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'role', t.role) order by t.position)
                         filter (where t.kind = 'member'), '[]'::jsonb))
    into v_old_team
  from public.startup_team t
  where t.startup_id = v_startup.id;

  select jsonb_build_object(
           'f', coalesce((select jsonb_agg(jsonb_build_object('name', trim(f ->> 'name'), 'role', trim(f ->> 'role'),
                                                               'linkedin', nullif(trim(f ->> 'linkedin'), '')) order by o)
                          from jsonb_array_elements(v_founders) with ordinality as e(f, o)), '[]'::jsonb),
           'm', coalesce((select jsonb_agg(jsonb_build_object('name', trim(m ->> 'name'), 'role', trim(m ->> 'role')) order by o)
                          from jsonb_array_elements(v_members) with ordinality as e(m, o)), '[]'::jsonb))
    into v_new_team;

  if v_new_team is distinct from v_old_team then
    v_published := v_published + 1;
    -- Keep each founder's email and phone where the position is unchanged; founder 1 always keeps
    -- the VERIFIED account email and phone (it cannot be edited here).
    select coalesce(jsonb_object_agg(t.position::text, jsonb_build_object('email', t.email, 'phone', t.phone)), '{}'::jsonb)
      into v_old_contacts
    from public.startup_team t
    where t.startup_id = v_startup.id and t.kind = 'founder';

    delete from public.startup_team t where t.startup_id = v_startup.id;
    for i in 0 .. jsonb_array_length(v_founders) - 1 loop
      insert into public.startup_team (startup_id, kind, position, name, role, email, phone, linkedin, is_account_holder)
      values (
        v_startup.id, 'founder', i,
        trim(v_founders -> i ->> 'name'),
        trim(v_founders -> i ->> 'role'),
        case when i = 0 then v_profile.email
             else coalesce(nullif(trim(v_founders -> i ->> 'email'), ''), v_old_contacts -> i::text ->> 'email') end,
        case when i = 0 then right(regexp_replace(coalesce(v_profile.phone, ''), '[^0-9]', '', 'g'), 10)
             else v_old_contacts -> i::text ->> 'phone' end,
        nullif(trim(v_founders -> i ->> 'linkedin'), ''),
        i = 0);
    end loop;
    if jsonb_array_length(v_members) > 0 then
      for i in 0 .. jsonb_array_length(v_members) - 1 loop
        insert into public.startup_team (startup_id, kind, position, name, role)
        values (v_startup.id, 'member', i, trim(v_members -> i ->> 'name'), trim(v_members -> i ->> 'role'));
      end loop;
    end if;
  end if;

  -- ---- Key fields: name, category, stage -> approval requests. ----
  foreach v_key in array array['name', 'category', 'stage'] loop
    declare
      v_from text := case v_key when 'name' then v_startup.name when 'category' then v_startup.category else v_startup.stage end;
      v_to   text := nullif(trim(p_profile ->> v_key), '');
    begin
      if v_to is not null and v_to is distinct from v_from then
        -- Same limits as the columns, checked here because the value is not written yet.
        if (v_key = 'name' and char_length(v_to) not between 2 and 120)
           or (v_key = 'category' and char_length(v_to) not between 2 and 60)
           or (v_key = 'stage' and v_to not in ('idea', 'prototype', 'mvp', 'early-revenue', 'growth')) then
          raise exception 'invalid_%', v_key;
        end if;
        update public.requests r set status = 'withdrawn'
        where r.startup_id = v_startup.id and r.type = 'profile_change'
          and r.status = 'pending' and r.payload ->> 'key' = v_key;
        insert into public.requests (type, sender_id, sender_role, startup_id, payload)
        values ('profile_change', v_uid, 'startup', v_startup.id,
                jsonb_build_object('key', v_key,
                                   'field', case v_key when 'name' then 'Startup name' when 'category' then 'Category' else 'Stage' end,
                                   'from', v_from, 'to', v_to, 'value', v_to));
        v_sent := v_sent + 1;
      end if;
    end;
  end loop;

  -- ---- Documents: the pitch deck publishes; company documents need approval. ----
  for v_key, v_doc in select * from jsonb_each(p_new_docs) loop
    if v_key not in ('pitch', 'coi', 'pan', 'gst', 'dpiit') or jsonb_typeof(v_doc) <> 'object' then
      raise exception 'invalid_document';
    end if;
    if split_part(coalesce(v_doc ->> 'path', ''), '/', 1) <> v_uid::text then
      raise exception 'invalid_path';
    end if;
    -- Same type and size rules as startup_documents (pitch: PDF 20 MB; others: PDF/JPEG 10 MB).
    if (v_doc ->> 'mime') not in ('application/pdf', 'image/jpeg')
       or (v_key = 'pitch' and (v_doc ->> 'mime') <> 'application/pdf')
       or coalesce((v_doc ->> 'size')::integer, 0) not between 1 and (case when v_key = 'pitch' then 20971520 else 10485760 end)
       or char_length(coalesce(v_doc ->> 'name', '')) not between 1 and 200 then
      raise exception 'invalid_document';
    end if;

    if v_key = 'pitch' then
      insert into public.startup_documents (startup_id, doc_type, storage_path, file_name, size_bytes, mime_type, status, scan_status, uploaded_at)
      values (v_startup.id, 'pitch', v_doc ->> 'path', left(v_doc ->> 'name', 120), (v_doc ->> 'size')::integer, 'application/pdf', 'pending', 'pending', now())
      on conflict (startup_id, doc_type) do update
        set storage_path = excluded.storage_path, file_name = excluded.file_name, size_bytes = excluded.size_bytes,
            mime_type = excluded.mime_type, status = 'pending', scan_status = 'pending', uploaded_at = now();
      v_published := v_published + 1;
    else
      select d.file_name into v_old_name
      from public.startup_documents d
      where d.startup_id = v_startup.id and d.doc_type = v_key;

      update public.requests r set status = 'withdrawn'
      where r.startup_id = v_startup.id and r.type = 'profile_change'
        and r.status = 'pending' and r.payload ->> 'key' = 'doc:' || v_key;
      insert into public.requests (type, sender_id, sender_role, startup_id, payload)
      values ('profile_change', v_uid, 'startup', v_startup.id,
              jsonb_build_object('key', 'doc:' || v_key,
                                 'field', case v_key when 'coi' then 'Certificate of Incorporation'
                                                     when 'pan' then 'Company PAN'
                                                     when 'gst' then 'GST certificate'
                                                     else 'DPIIT recognition' end,
                                 'from', coalesce(v_old_name, ''), 'to', left(v_doc ->> 'name', 120),
                                 'value', jsonb_build_object('path', v_doc ->> 'path', 'name', left(v_doc ->> 'name', 120),
                                                             'size', (v_doc ->> 'size')::integer, 'mime', v_doc ->> 'mime')));
      v_sent := v_sent + 1;
    end if;
  end loop;

  perform public.write_audit('startup.profile_saved', 'startups', v_startup.id::text,
                             jsonb_build_object('published', v_published, 'sent_for_approval', v_sent));

  return query select v_published, v_sent;
end;
$$;

revoke all on function public.save_startup_profile(jsonb, jsonb) from public, anon;
grant execute on function public.save_startup_profile(jsonb, jsonb) to authenticated;


-- ---------------------------------------------------------------------------
-- 8. cancel_startup_profile_change(key): the startup cancels its own waiting key change
--    ("name", "category", "stage" or "doc:<id>"). The uploaded file of a cancelled document
--    change is removed by the clean-up job.
-- ---------------------------------------------------------------------------
create function public.cancel_startup_profile_change(p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.requests r set status = 'withdrawn'
  where r.startup_id = public.my_startup_id()
    and r.type = 'profile_change'
    and r.status = 'pending'
    and r.payload ->> 'key' = p_key;

  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'not_found';
  end if;
  perform public.write_audit('startup.profile_change_cancelled', 'startups', public.my_startup_id()::text,
                             jsonb_build_object('key', p_key));
end;
$$;

revoke all on function public.cancel_startup_profile_change(text) from public, anon;
grant execute on function public.cancel_startup_profile_change(text) to authenticated;
