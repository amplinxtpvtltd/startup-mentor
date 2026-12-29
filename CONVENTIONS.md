# Conventions: how screens are built in this app

Read this before adding or changing a screen. It keeps every screen written the same way,
so any engineer can pick up any file.

Specs: `PRD/Startup/Startup_Portal_PRD.md`, `PRD/Mentor/Mentor_Portal_PRD.md`, `PRD/System_Design.md`.
Look and behaviour reference: the HTML prototype in `code/startup/` and `code/mentor/`.
**The prototype is read-only. Never edit, move or delete anything in `code/`.**

## 1. Stack and commands

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS v4 (compiled, no CDN).

```
npm run typecheck     # tsc --noEmit        must pass
npm run lint          # eslint .            must pass
npm run build         # production build    (the lead runs this, see section 9)
```

## 2. Folder map

| Folder | What goes there |
|---|---|
| `src/app/(auth)/` | Login, signup, code screens, invitation pages (no portal frame). |
| `src/app/startup/(portal)/` | Logged-in Startup pages. Framed by `PortalShell` (header, side menu, bell). |
| `src/app/startup/register/` | Registration wizard (own frame, startup has not submitted yet). |
| `src/app/mentor/(portal)/` | Logged-in Mentor pages. Framed by `PortalShell`. |
| `src/app/mentor/(onboarding)/` | Mentor joining screens: onboarding wizard, approval status (own frame). |
| `src/components/ui/` | **Shared** building blocks (button, fields, modal, tabs...). Do not edit. |
| `src/components/portal/` | **Shared** shell (header, menu, bell, support). Do not edit. |
| `src/components/startup/<feature>/` | Components of one Startup feature. |
| `src/components/mentor/<feature>/` | Components of one Mentor feature. |
| `src/lib/startup/<feature>.ts` | Types + async data functions of one Startup feature (the "API seam"). |
| `src/lib/mentor/<feature>.ts` | Same for Mentor. (`src/lib/mentor/types.ts` already has the shared Mentor types.) |
| `src/lib/portal/` | Shared: `routes.ts` (every page address), `types.ts`, `session-context.tsx`. |
| `src/demo/` | **Fake data and fake behaviour. Deleted before release.** |

`(portal)`, `(onboarding)` and `(auth)` are route groups: the name in brackets is not part of the address.
`src/app/startup/(portal)/dashboard/page.tsx` is served at `/startup/dashboard`.

## 3. Shared building blocks: reuse, do not rebuild

Import from `@/...`. If one of these almost fits, use it anyway and add what is missing in your own feature folder.

- **UI** (`@/components/ui/`): `Button`, `ButtonLink`, `PrimaryButton` (full width, for forms), `Icon`, `Badge`, `Card`, `CardHeader`,
  `PageContainer`, `PageHeader`, `EmptyState`, `Tabs`, `Modal`, `useToast` / `ToastProvider`, `TextField`, `PasswordField`,
  `PhoneField`, `Select`, `Textarea`, `ProgressBar`, `Alert`, `BrandMark`.
- **Auth parts** (`@/components/auth/`): `StepIndicator`, `OtpInput`, `Segmented`, `TermsCheckbox`, `AuthShell` (+ `CardBand`, `HeroIcon`, `ScreenTitle`), `Divider`, `GoogleButton`, `ResendTimer`.
- **Session**: `usePortalSession`, `useStartupSession`, `useMentorSession` (`@/lib/portal/session-context`): user, access state, notifications.
- **Addresses**: `startupRoutes`, `mentorRoutes` (`@/lib/portal/routes`) and the auth ones in `@/lib/auth/routes`. Never type an address by hand and never use `.html` links.
- **Dates (IST)**: `@/lib/datetime` (`formatDate`, `formatTime`, `formatDateTime`, `timeAgo`, `istAt`, `DAY`, `HOUR`, `MINUTE`).
- **Validation**: `@/lib/validation` (name, email, phone, password rules). **Masking**: `@/lib/format`.
- **Browser storage**: `@/lib/storage` (`readStored`, `writeStored`, `removeStored`). Never call `localStorage` directly.
- **Shared demo data**: Mentor portal: `@/demo/mentor/demoData` (`buildMentorDemo`) and `@/demo/mentor/mentorStore`.
  Startup mentors: `@/demo/startup/mentorsData`. Startup access/dates: `@/demo/startup/demoState`. Placeholder PDFs: `@/demo/downloadPdf`.

## 4. How to build a screen

1. **The page** (`page.tsx`) is a thin Server Component. It reads `params` / `searchParams`
   (in Next 16 both are **Promises**: `const { id } = await params`), loads data, and renders components.
   Unknown id: call `notFound()` from `next/navigation`.
2. **Interactive parts** are Client Components (`"use client"` on the first line): forms, tabs, filters, pop-ups.
3. **Data goes through the "API seam"**: `src/lib/<portal>/<feature>.ts` exports the types and `async` functions
   (`getSessions()`, `saveProfile(input)`, `withdrawRequest(id)`). Pages and components call only those.
   Their bodies call demo code today. Put a short comment at the top listing what the real call becomes
   (Supabase table / RPC, and which rule the server must enforce). See `src/lib/auth/api.ts` for the pattern.
4. **Demo data** lives in `src/demo/<portal>/<feature>.ts` (fictional names, `example.com` emails, `+91 98765 43210`).
5. **Filters, tabs, sort** that should survive a refresh go in the address (`?tab=past`). Server page reads `searchParams`,
   a client component changes it with `router.replace(...)` inside `useTransition`. Do **not** use `useSearchParams()`.
6. **Drafts and demo state saved in the browser** (wizard drafts, saved notes, "read" flags) use `@/lib/storage` inside Client Components only.
   Never read storage in a Server Component and never during the first render (the server has no storage and the page would
   not match). Use `useSyncExternalStore` or read inside `useEffect`. In production, drafts autosave to the server instead.
7. **Dates**: demo dates are relative to now (`istAt(2, 17, 30)` = day after tomorrow 5:30 PM IST). Compute them in the
   Server Component or the data function, and pass numbers down. Never call `Date.now()` or `Math.random()` while a
   Client Component renders (lint blocks it): take `now` as a prop, or create it inside an event handler / effect.
8. **Prototype `?demo=...` switches** (for example `?demo=empty`, `?demo=no-link`) stay, as demo-only code tagged `PROTOTYPE ONLY – remove before release`.
9. **Not found / error / empty / loading states** from the prototype and PRD are part of the screen, build them.
10. **Navigation**: link straight to the next page's route. No `alert()`, no "coming soon", no dead buttons.
    If a target page belongs to another group that is not built yet, still link to its planned route from `routes.ts`.

## 5. Writing the code (required)

- **Comments explain what each block does and why**, in plain short sentences, for an engineer who has never seen the screen.
  Cover: the file's purpose (top comment, name the PRD screen id), components and props, state, event handlers, conditions,
  storage keys, validation rules. Do not comment the obvious (`// set the state`).
- **Every demo-only part** carries the tag `PROTOTYPE ONLY – remove before release`. The whole `src/demo` folder is
  also deleted before go-live. Search for the tag to find everything.
- **Security** (project rules): no secrets, tokens or real personal data. React escapes text, so render user text as text.
  Never use `dangerouslySetInnerHTML` except for HTML that went through an allow-list sanitizer. Validate every input
  in the browser for feedback **and say in a comment that the server repeats it**. Limit lengths (`maxLength`).
  Browser storage keys start with `aeco.` (the wrapper adds it). Never store passwords, tokens or codes there.
- **No `any`**, no `@ts-ignore`. Keep files focused: split a file when it passes about 400 lines.
- **Accessibility**: every input has a label, errors are tied to inputs (`aria-describedby`), icons are `aria-hidden`
  (`Icon` does this), tap targets are at least 44px, headings go in order (one `h1` per page), pop-ups use `Modal`,
  tabs use `Tabs`, and motion respects "Reduce motion". Colour is never the only signal.
- **Responsive**: one file works on phone, tablet and desktop (the prototype already does). Check the prototype's phone layout.

## 6. Matching the prototype

Port the **look, copy, spacing and behaviour** of the prototype page. Same wording, same states, same Material Symbols icons.
Remove from the prototype: the Tailwind CDN `<script>`, its `tailwind.config`, `<link>` tags for fonts, inline `<script>` blocks
(re-write as React), and page-specific `<style>` blocks (use Tailwind classes, or a `*.module.css` next to your component).
**Do not edit `src/app/globals.css`.**

Tailwind v4 class changes to apply while porting from the prototype's v3 classes:

| Prototype (v3) | Use (v4) |
|---|---|
| `bg-gradient-to-r` / `-br` / `-b` | `bg-linear-to-r` / `-br` / `-b` |
| `outline-none` | `outline-hidden` |
| `ring` (alone) | `ring-3` (a bare `ring` is now 1px) |
| `flex-shrink-0`, `flex-grow` | `shrink-0`, `grow` |
| `border` with no colour class | add a colour, e.g. `border-border-subtle` (default is now `currentColor`) |
| `!w-auto` | `w-auto!` also works, the leading `!` still works too |

All colour and type tokens the prototype uses exist in `globals.css` (`text-body-md`, `text-label-md`, `bg-surface-card`,
`text-status-warning`, `bg-warning-container`...). Inside the Mentor portal `status-warning` / `warning-container` are the
darker amber automatically (`data-portal="mentor"`).

### Motion

All movement lives in `src/components/motion/`. New screens get it for free when they use the shared cards, buttons, tabs and pop-ups.

- `motion.css`: every animation. Add new ones inside its "no-preference" block, so "Reduce motion" always gives a still page.
- `SiteScene`: the building-site drawing. `AuthScene` (login, system pages), `WizardScene` (one floor per finished step), `SmallScene` (dashboard greeting, end of portal pages).
- `useGlide` (sliding marker of tabs and menus), `CountUp` (dashboard numbers), `FlyingAvatar` (tile that flies from a list card to the profile).
- `MovingList`: use it instead of `<ul>`, `<div>` or `<tbody>` for a list people filter or sort; rows glide to their new place.
- `buttonTick`: the green tick on a main button. A success message (`showToast`) draws it by itself. Before leaving a page after a form: `await finishButton()`. Only after the server said yes.
- `crane` + `CraneArrival`: login lifts the card, the dashboard cards are lowered in. `SlideToSubmit`: last registration step.
- `NightScene`: the big moments only ("Application submitted", "Onboarding submitted", "You're selected"). `moments` tells the next page that it just happened; `AccessMoment` notices newly opened menu rows.
- No animation library. Keep movement under half a second. The login crane and the big moments are the only exceptions: they play once, a tap or a key skips them, and a timer always ends them.
- Not wanted: 3D, effects that follow the mouse, animated card borders, letter-by-letter text.

## 7. What you may and may not touch

- Create files **only** inside the folders your task names (and new `src/lib/<portal>/<feature>.ts`, `src/demo/<portal>/<feature>.ts`,
  `src/components/<portal>/<feature>/`).
- **Do not edit** shared files: `src/components/ui/*`, `src/components/portal/*`, `src/components/auth/*`, `src/lib/portal/*`,
  `src/lib/auth/*`, `src/lib/*.ts`, `src/demo/portalDemo.ts`, `src/demo/DemoPortalSession.tsx`, `src/demo/mentor/*`,
  `src/demo/startup/demoState.ts`, `src/demo/startup/mentorsData.ts`, `src/app/globals.css`, `src/app/layout.tsx`, `next.config.ts`,
  `package.json`. If you need a change there, list it in your final report and work around it locally.
- **Do not install packages.**
- Do not start a dev server or run `next build` (several people work in this folder at once; the lead builds and checks in a browser).

## 8. Checks to run before you report

```
npx tsc --noEmit                              # look only at errors in YOUR files; other people's files may be mid-work
npx eslint src/app/<your folders> src/components/<your folders> src/lib/<your files> src/demo/<your files>
```

Fix everything in your files. Then re-read each of your files once for: missing comments, demo parts without the tag,
`.html` links, `alert(`, `any`, hand-typed addresses, hard-coded dates.

## 9. Final report (keep it short)

1. Files created (grouped by folder).
2. Screens done / anything in the prototype you deliberately did not port, and why.
3. Requests for changes to shared files (exact change needed).
4. Anything in the prototype that contradicts the PRD.
