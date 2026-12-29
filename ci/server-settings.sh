# ---------------------------------------------------------------------------
# Settings for the migrate and deploy jobs. Loaded by .gitlab-ci.yml:  . ./ci/server-settings.sh
#
# The app runs on the same VM as Supabase, so these can be read there. Nobody has
# to copy keys into GitLab, and a changed Supabase key is used by the next deploy.
# A GitLab CI/CD variable with the same name still wins.
#
# The runner already controls Docker on this VM, so this gives it no new access.
# Secret values are never printed.
# ---------------------------------------------------------------------------

# Prints one setting of a Supabase container, or nothing if it is not there.
container_env() {
  docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$1" 2>/dev/null | sed -n "s/^$2=//p" | head -n 1 || true
}

# 1. Server key (signup, login lock, emailed codes).
if [ -z "${SUPABASE_SECRET_KEY:-}" ]; then
  SUPABASE_SECRET_KEY=$(container_env supabase-storage SERVICE_KEY)
  if [ -z "$SUPABASE_SECRET_KEY" ]; then SUPABASE_SECRET_KEY=$(container_env supabase-studio SUPABASE_SERVICE_KEY); fi
  if [ -z "$SUPABASE_SECRET_KEY" ]; then SUPABASE_SECRET_KEY=$(container_env supabase-kong SUPABASE_SERVICE_KEY); fi
  if [ -n "$SUPABASE_SECRET_KEY" ]; then echo "Server key: read from Supabase on this VM"; fi
fi

# 2. Address people open: the same host as Supabase, on the portal's port.
#    Only for plain http. Behind HTTPS and a domain name, set PORTAL_SITE_URL in GitLab.
if [ -z "${PORTAL_SITE_URL:-}" ]; then
  case "${NEXT_PUBLIC_SUPABASE_URL:-}" in
    http://*)
      site_host=${NEXT_PUBLIC_SUPABASE_URL#http://}
      PORTAL_SITE_URL="http://${site_host%%[:/]*}:${APP_PORT:-3000}"
      echo "Portal address: same host as Supabase, port ${APP_PORT:-3000}"
      ;;
  esac
fi

# 3. Mailbox for the emailed codes: reuse the one Supabase sends with, if a real one is set there.
#    "supabase-mail" and example.com are the placeholders of a new installation: they send nothing.
if [ -z "${SMTP_HOST:-}" ]; then
  mail_host=$(container_env supabase-auth GOTRUE_SMTP_HOST)
  case "$mail_host" in
    "" | supabase-mail | *example.com) echo "Mail: no mailbox is set up yet - signup and password codes will not be sent" ;;
    *)
      SMTP_HOST=$mail_host
      SMTP_PORT=$(container_env supabase-auth GOTRUE_SMTP_PORT)
      SMTP_USER=$(container_env supabase-auth GOTRUE_SMTP_USER)
      SMTP_PASSWORD=$(container_env supabase-auth GOTRUE_SMTP_PASS)
      SMTP_FROM=$(container_env supabase-auth GOTRUE_SMTP_ADMIN_EMAIL)
      echo "Mail: using the mailbox set up in Supabase"
      ;;
  esac
fi
