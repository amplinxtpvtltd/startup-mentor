-- ============================================================================
-- "Remember this device for 30 days" for the Superadmin login.
--
-- After a correct emailed code the browser gets a random token in a protected cookie.
-- Here only its hash is kept. While it is valid, that browser needs the password but no
-- new code. The password is always required. Only the server (service key) reads or
-- writes this table: no signed-in person can.
--
-- A device is forgotten when the person's status or role changes (below) and when their
-- password is reset (superadmin/src/lib/auth/api.ts).
--
-- Rollback: drop trigger profiles_forget_admin_devices on public.profiles;
--           drop function public.forget_admin_devices(); drop table public.admin_trusted_devices;
-- ============================================================================

create table public.admin_trusted_devices (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  token_hash   text not null unique check (char_length(token_hash) = 64),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  expires_at   timestamptz not null
);
create index admin_trusted_devices_user on public.admin_trusted_devices (user_id);

alter table public.admin_trusted_devices enable row level security; -- no policy: only the server
revoke all on table public.admin_trusted_devices from anon, authenticated;
grant select, insert, update, delete on table public.admin_trusted_devices to service_role;

create function public.forget_admin_devices()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.admin_trusted_devices d where d.user_id = new.id;
  return new;
end;
$$;
revoke all on function public.forget_admin_devices() from public, anon, authenticated;

create trigger profiles_forget_admin_devices
  after update of status, role on public.profiles
  for each row when (old.status is distinct from new.status or old.role is distinct from new.role)
  execute function public.forget_admin_devices();
