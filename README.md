# mentor_startup

One Next.js app for the **Startup** and **Mentor** portals of AECO Collective (AmpliNxt ConTech Foundry).
The account's role decides which pages open. Specs: `PRD/Startup/Startup_Portal_PRD.md`,
`PRD/Mentor/Mentor_Portal_PRD.md`, `PRD/System_Design.md`.

## Run

```
npm install
npm run dev          # http://localhost:3000
npm run lint         # must pass before a merge
npm run typecheck    # must pass before a merge
npm run build && npm start
```

## Status

All screens of the prototypes are built and were checked side by side against them (`code/startup`, `code/mentor`):

- **Auth** (shared): `/login`, `/signup`, `/signup/complete`, `/verify-email`, `/verify-phone`, `/verify-login`, `/forgot-password`
  (Startup / Mentor switch with `?role=mentor`; the role is fixed per account), plus the mentor invitation pages
  `/accept-invite`, `/invite-expired`, `/invite-used`.
- **Startup**: registration `/startup/register/step-1…7` and `/startup/register/success`; portal `/startup/dashboard`,
  `application`, `onboarding`, `boot-camp`, `mentors` (+ `/[id]`), `sessions`, `investor-connect`, `profile` (+ `/edit`).
- **Mentor**: onboarding `/mentor/onboarding/step-1, 2, 3, 5, 7` and `/mentor/onboarding/approval-status`; portal
  `/mentor/dashboard`, `requests` (+ `/[id]`), `sessions` (+ `/[id]/notes`), `startups` (+ `/[id]`), `profile`,
  `notifications`, `association-ended`.
- **System pages**: `not-found` (404), `error` / `global-error` (500), `/maintenance`, `/session-expired`,
  `/mentor/offline`, `/mentor/something-went-wrong`, and a loading skeleton for the Mentor portal.

Not built yet: legal pages (`/privacy`, `/terms`, `/support`), Supabase connection, role guard (middleware), Dockerfile.
`CONVENTIONS.md` lists the rules every screen follows. `?demo=` switches on the pages are prototype-only.

## Folder map

| Folder | What is inside |
|---|---|
| `src/app/(auth)/` | One page per auth screen (thin: reads the role from the address, draws the form). |
| `src/features/auth/components/` | Auth screens' parts: forms, code boxes, step marker, role switch. |
| `src/shared/ui/` | Small shared pieces: button, text / password / phone fields, alert, icon. |
| `src/features/auth/lib/` | `role.ts` (roles), `routes.ts` (every page address), `types.ts`, `api.ts` (the only door to the backend). |
| `src/shared/utils/` | `validation.ts`, `format.ts`, `datetime.ts` (IST), `storage.ts`, `safePath.ts` / `safeUrl.ts` (open-redirect and link safety), hooks. |
| `src/features/startup/lib/`, `src/features/mentor/lib/` | One file per feature: types, rules and the **API door** (`api.ts` and friends). Swap the body for the real call. |
| `src/features/startup/components/`, `src/features/mentor/components/`, `src/shared/states/` | Screens of each portal and the system pages. |
| `src/demo/` | **Fake data and fake backend. Delete before release.** |

## Before go-live

1. Replace each function body in `src/features/auth/lib/api.ts` with the real Supabase call (notes are at the top of the file).
2. Delete `src/demo/` and every line tagged `PROTOTYPE ONLY – remove before release` (search for that text).
3. Add the middleware (JWT + role check) and a strict Content-Security-Policy with a per-request nonce.
4. Self-host the Material Symbols icon font (`src/app/layout.tsx`).
5. Secrets live only in environment variables or the vault, never in the repo. Only `.env.example` (names, no values) may be committed.
