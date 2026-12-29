# ---------------------------------------------------------------------------
# Dockerfile (simple, one stage) - packs the Superadmin panel into an image.
#
# The Superadmin panel is its own container on its own HTTPS admin URL
# (System Design §2, decided 15 Dec 2026). Same recipe as mentor_startup.
#
# Build:  docker build -t aeco-superadmin:0.1.0 \
#           --build-arg NEXT_PUBLIC_SUPABASE_URL=https://api.<your-domain> \
#           --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key> .
# Run:    docker run -p 3300:3300 aeco-superadmin:0.1.0
#
# Secrets (SUPABASE_SECRET_KEY, SMTP password) are NEVER put in the image.
# Pass them at run time (Docker secrets / vault).
# ---------------------------------------------------------------------------

# 1. Small Linux with Node. Version is pinned (no "latest").
FROM node:22.14.0-alpine3.21

# 2. Work inside /app.
WORKDIR /app

# 3. Install packages first so Docker can reuse this slow step when only code changes.
COPY package.json package-lock.json ./
RUN npm ci

# 4. Copy the app code (.dockerignore keeps .env, node_modules etc. out).
COPY . .

# 5. Public, browser-safe settings, written into the browser code at BUILD time.
#    Never a secret key here.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

# 6. Build. "standalone" output needs the static files copied next to its server.
RUN npm run build && cp -r .next/static .next/standalone/.next/static

# 7. Run settings: production mode, listen on all networks, port 3300.
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3300
EXPOSE 3300

# 8. Health check: the login page must answer (it needs no session).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3300/login || exit 1

# 9. Drop root: run as the normal user "node".
USER node
CMD ["node", ".next/standalone/server.js"]
