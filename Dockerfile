# ---------------------------------------------------------------------------
# Dockerfile (simple, one stage) - packs the Startup + Mentor portal into an image.
#
# Read it top to bottom: each step is one line of work.
# Trade-off: the image is bigger than a multi-stage one (it keeps the build
# tools). It is easier to read; we can switch to multi-stage later.
#
# Build:  docker build -t mentor-startup:0.1.0 \
#           --build-arg NEXT_PUBLIC_SUPABASE_URL=http://<vm-ip>:8000 \
#           --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key> .
# Run:    docker run -p 3000:3000 mentor-startup:0.1.0
#
# Secrets (SUPABASE_SECRET_KEY, passwords) are NEVER put in the image.
# Pass them at run time (environment variables / vault).
# ---------------------------------------------------------------------------

# 1. Start from a small Linux with Node installed. Version is pinned (no "latest").
FROM node:22.14.0-alpine3.21

# 2. Work inside the /app folder (Docker creates it if it is missing).
WORKDIR /app

# 3. Install packages. We copy the package files first so Docker can reuse
#    this slow step when only the code changes.
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

# 4. Copy the app code (.dockerignore keeps .env, node_modules etc. out).
COPY --chown=node:node . .

# 5. Public settings. They are written into the browser code at BUILD time.
#    Only browser-safe values here (URL, publishable key). Never a secret key.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
# Address behind "Contact support". Empty = the link is hidden.
ARG NEXT_PUBLIC_MENTOR_SUPPORT_EMAIL=
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
    NEXT_PUBLIC_MENTOR_SUPPORT_EMAIL=$NEXT_PUBLIC_MENTOR_SUPPORT_EMAIL

# 6. Build the app. next.config.ts uses "standalone", which makes a small server
#    in .next/standalone. That server needs the static files next to it,
#    so we copy them there.
RUN npm run build && cp -r .next/static .next/standalone/.next/static

# 7. Run settings: production mode, listen on all networks, port 3000.
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000
EXPOSE 3000

# 8. Docker marks the container "unhealthy" if the site stops answering.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1

# 9. From here on, run as the normal user "node", not root. The install and build
#    above needed root; the running app does not. If someone hacks the app,
#    they only get this user's small rights.
USER node

# 10. Start the server.
CMD ["node", ".next/standalone/server.js"]
