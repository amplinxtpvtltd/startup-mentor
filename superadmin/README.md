# AECO Collective — Superadmin panel

Production Next.js app for the AmpliNxt team (Super Admin, Reviewer, Viewer). Runs as its own Docker
container on its own HTTPS admin URL (System Design §2). Specs: `PRD/Superadmin/Superadmin_Portal_PRD.md`,
`PRD/System_Design.md`. Look reference (read-only): `code/superadmin/`.

## Run

```
npm ci
npm run dev          # http://localhost:3300
npm run typecheck && npm run lint && npm run build
```

Settings: copy `.env.example` to `.env` (names only; values from the vault). Never commit `.env`.

## How it is put together

- `src/proxy.ts` — CSP nonce on every request; signed-out visitors go to `/login`.
- `src/lib/auth/` — login seam (email + password + email OTP, 5 tries → 5 min lock on the server), session check,
  role access map (`rbac.ts`). The database (RLS) enforces the same roles.
- `src/app/(panel)/layout.tsx` + `src/components/shell/` — persistent shell: sidebar (website), hamburger + footer tabs
  (mobile), bell.
- `src/lib/<feature>.ts` — the API seam per feature. **No demo data**: every unfinished backend call throws
  `notConnected(...)`, so the page shows the error screen instead of fake data.

## Go-live checklist

1. Replace every `notConnected(` call (search the code) with the Supabase / Edge Function call named in its
   "Backend contract" comment; run the SQL migrations for the tables they use.
2. Login: Supabase server client + Redis lock counters; session cookie httpOnly, Secure, SameSite=Strict.
3. Self-host the Material Symbols font, then remove `fonts.googleapis.com` / `fonts.gstatic.com` from the CSP in `src/proxy.ts`.
4. Put the admin URL behind the VPN / IP allow-list (System Design §2.1).

See `CONVENTIONS.md` before adding a screen.
