-- ============================================================================
-- Table rights for the server key (service_role).
--
-- Why: this database does not give service_role rights on new tables by itself. Without
-- them the server gets "permission denied" right after a correct password, so nobody can
-- log in, and invitation and password links fail too.
--
-- Only what the two apps do with the server key is granted (auth_flows and email_log
-- already have theirs). When server code starts to use another table with this key, add
-- the grant in a new migration.
--
-- Rollback: revoke the same rights from service_role.
-- ============================================================================

grant select, update         on table public.profiles               to service_role;
grant select, insert, update on table public.password_reset_links   to service_role;
grant select, update         on table public.invitations            to service_role;
grant insert                 on table public.credential_events      to service_role;
grant select, insert         on table public.admin_login_challenges to service_role; -- Superadmin
grant select, insert, delete on table public.admin_sessions         to service_role; -- Superadmin
