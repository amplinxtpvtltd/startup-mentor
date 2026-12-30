# ---------------------------------------------------------------------------
# Dockerfile (multi-stage) - packs the Startup + Mentor portal into an image.
#
# Three stages. Only the LAST one becomes the image that runs:
#   deps   installs the packages
#   build  compiles the app
#   run    keeps just the built server (no source code, no build tools)
#
# Needs BuildKit (the default in current Docker) for the "--mount=type=cache" lines.
#
# Build:  docker build -t mentor-startup:0.1.0 \
#           --build-arg NEXT_PUBLIC_SUPABASE_URL=http://<vm-ip>:8000 \
#           --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key> .
# Run:    docker run -p 3000:3000 mentor-startup:0.1.0
#
# Secrets (SUPABASE_SECRET_KEY, passwords) are NEVER put in the image.
# Pass them at run time (environment variables / vault).
# ---------------------------------------------------------------------------

# Small Linux with Node, shared by all stages. Version is pinned (no "latest").
FROM node:22.14.0-alpine3.21 AS base
WORKDIR /app
# Do not send Next.js usage statistics from our server.
ENV NEXT_TELEMETRY_DISABLED=1

# ---- Stage 1: install packages -------------------------------------------
FROM base AS deps
# Only the package files, so this slow step is reused when only code changes.
COPY package.json package-lock.json ./
# The cache mount keeps downloaded packages between builds, outside the image.
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

# ---- Stage 2: build the app ----------------------------------------------
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
# The app code (.dockerignore keeps .env, node_modules etc. out).
COPY . .

# Public settings. They are written into the browser code at BUILD time.
# Only browser-safe values here (URL, publishable key). Never a secret key.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
# Address behind "Contact support". Empty = the link is hidden.
ARG NEXT_PUBLIC_MENTOR_SUPPORT_EMAIL=
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
    NEXT_PUBLIC_MENTOR_SUPPORT_EMAIL=$NEXT_PUBLIC_MENTOR_SUPPORT_EMAIL

# next.config.ts uses "standalone": a small server with only the packages it needs.
# The cache mount makes the next build faster. Each app has its own cache id.
RUN --mount=type=cache,id=next-mentor-startup,target=/app/.next/cache npm run build

# ---- Stage 3: the image that runs ----------------------------------------
FROM base AS run

# Production mode, listen on all networks, port 3000.
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# Copy only the built server and the browser files. They stay owned by root,
# so the running app cannot change its own code.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
# The one folder the server may write to (its page and data cache).
RUN mkdir -p .next/cache && chown node:node .next/cache

# Run as the normal user "node", not root.
USER node
EXPOSE 3000

# Docker marks the container "unhealthy" if the site stops answering.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1

# Start the server.
CMD ["node", "server.js"]
