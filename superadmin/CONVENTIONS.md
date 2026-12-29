# Conventions: how screens are built in the Superadmin panel

Read this before adding or changing a screen. Every screen is written the same way, so any engineer can pick up any file.

- Specs: `PRD/Superadmin/Superadmin_Portal_PRD.md`, `PRD/System_Design.md`.
- Look, copy and behaviour reference: the HTML prototype in `code/superadmin/`.
  **The prototype is read-only. Never edit, move or delete anything in `code/`.**
- **This is a production build. There is NO demo data and NO demo behaviour.** Do not port `demo-data.js`,
  `credentials.js`, fake delays, `?state=` / `?skeleton=` review switches, demo OTP codes, or `localStorage`
  "saves". No `PROTOTYPE ONLY` tags may exist in this app.

## 1. Stack and commands

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS v4 (compiled, no CDN). Port 3300.

```
npm run typecheck     # tsc --noEmit     must pass
npm run lint          # eslint .         must pass
npm run build         # the lead runs this
```

Next.js 16 notes: `params` and `searchParams` are **Promises** (`const { id } = await params`). Middleware is called
`src/proxy.ts`. Docs: `node_modules/next/dist/docs/`.

## 2. Folder map

| Folder | What goes there |
|---|---|
| `src/app/(auth)/` | Login, login code, forgot / reset password, accept invite (no panel frame). |
| `src/app/(panel)/<feature>/` | Logged-in pages. Framed by `AdminShell` (header, sidebar, bell, footer tabs). |
| `src/app/(panel)/<feature>/actions.ts` | `"use server"` actions of that feature (Accept, Reject, Save...). |
| `src/components/ui/` | **Shared** building blocks. Do not edit. |
| `src/components/shell/` | **Shared** panel frame and menu. Do not edit. |
| `src/components/<feature>/` | Client components of one feature. |
| `src/lib/<feature>.ts` | Types + async data functions of one feature: the **API seam** (server-only). |
| `src/lib/` (root files) | **Shared** helpers. Do not edit. |

## 3. Shared building blocks: reuse, do not rebuild

- **UI** (`@/components/ui/`): `Button`, `ButtonLink`, `PrimaryButton`, `Icon`, `Badge` (tones amber / green / grey / blue / red / navy),
  `StatusBadge` (`kind` + `status`, PRD §7 colours), `Card`, `CardHeader`, `PageContainer`, `PageHeader`, `EmptyState`, `Tabs`,
  `Modal`, `useToast`, `TextField`, `PasswordField`, `PasswordStrength`, `Select`, `Textarea`, `Alert` (error / warning / success / info),
  `Sk`, `SkeletonPage`, `ListPageSkeleton`, `DetailPageSkeleton`.
- **List parts** (`@/components/ui/`): `Pager` ("Showing x–y of z" + Previous / Next; `hrefFor` for links or `onPage` for buttons,
  optional `sizes` / `onSize` "Rows" choice), `RowMenu` (the "⋮" row menu; items are links `{ label, href }` or actions
  `{ label, onSelect, danger? }`, optional `icon`), `SearchBox` (server search via `?q=`, waits for a typing pause, Enter sends at once),
  `FiltersButton` (mobile "Filters" button with the applied count; opens the filters sheet).
- **Fields**: `.field` (text inputs, drop-downs) and `.otp-box` are global styles in `src/app/globals.css`. `TextField` and `Select`
  apply `.field` themselves; pass only layout classes (`tabular-nums`, width, margin, `lg:h-10`). Never re-create the field look.
- **Auth parts** (`@/components/auth/`): `OtpInput`, `ResendTimer`.
- **Addresses**: `adminRoutes`, `authRoutes` from `@/lib/routes` (document links too: `adminRoutes.applicationDocument`,
  `adminRoutes.onboardingDocument`). Never type an address by hand, never `.html`.
- **Roles**: `requireSection(section)` (`@/lib/auth/session`) returns the session; `canView`, `canEdit`, `canSeeTeamAndAudit`
  (`@/lib/auth/rbac`).
- **Statuses**: `@/lib/status` (labels + colours for every status). Kinds: `request`, `session`, `offer`, `support`, `application`,
  `review` (application in review), `round`, `cohort`, `document`, `mentor`, `mentor_approval`, `mentor_invite`, `invitation`,
  `user`, `team`, `sop`, `bootcamp`. Render with `<StatusBadge kind=… status=… />`. Add nothing ad hoc; if a status is missing, report it.
- **Ids**: `isRecordId` (`@/lib/ids`) for every id read from the address or the browser (letters, digits, `-`, `_`, max 64).
- **Avatars**: `initialsOf` (`@/lib/format`).
- **Dates (IST)**: `@/lib/datetime` (`formatDate`, `formatTime`, `formatDateTime`, `timeAgo`, `daysUntilIst`, `currentTime`).
- **Validation**: `@/lib/validation` (email, name, password, OTP rules). **Safe links**: `@/lib/safeUrl` (`safeHttpsUrl`, `isOptionalHttpsUrl`).
- **Backend seam**: `notConnected`, `safeAction`, `ActionResult`, `GENERIC_ERROR` from `@/lib/backend`.

## 4. How to build a screen

1. **Page** (`page.tsx`) is a Server Component:
   ```tsx
   export const metadata: Metadata = { title: "Requests" };
   export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
     const session = await requireSection("requests");          // role check FIRST
     const { tab } = await searchParams;
     const data = await getRequests();                         // API seam
     return <RequestsView data={data} tab={...} canEdit={canEdit(session.role, "requests")} now={currentTime()} />;
   }
   ```
   Unknown id → `notFound()`. The page title appears once, as the `<h1>` in the content (no title in the top bar).
   Use `src/app/(panel)/dashboard/page.tsx` as the worked example.
2. **Interactive parts** are Client Components (`"use client"` first line): tabs, filters, search, pop-ups, forms.
3. **Data goes through the API seam** `src/lib/<feature>.ts`: final types + `async` functions whose body is
   `return notConnected("fnName (table / RPC)")`. Top comment = **Backend contract**: the table / view / RPC to call, and the rule the
   server must enforce (role, RLS, audit row, atomic capacity check...). See `src/lib/dashboard.ts`.
   Statuses use the snake_case values in `@/lib/status`. Times are numbers (ms, UTC).
4. **Changes go through server actions** in `src/app/(panel)/<feature>/actions.ts`:
   - First line of each action: `const session = await requireSection("<section>")` and `if (!canEdit(session.role, "<section>")) return { ok: false, message: "You do not have permission to do this." }`.
   - **Validate every input again on the server** (the browser check is only for feedback): types, lengths, required reason, `https://` link,
     future date... Return `{ ok: false, message, fieldErrors }`.
   - Call the seam through `safeAction("what", () => seamFn(...))`, then `revalidatePath(...)` on success.
   - Never trust ids or roles sent by the browser beyond looking them up; the seam / database checks ownership and state.
5. **Client side of an action**: `useTransition` (or `useActionState`) → disable the button while pending (`loading`) → on `ok` show a toast
   and close the pop-up; on error show the message in an `Alert` (or under the field). Never pretend a save happened.
6. **Tabs, filters, sort, search, page** that should survive a refresh go in the address (`?tab=approve&q=…&page=2`). The server page reads
   `searchParams`; the client component changes it with `router.replace(...)` inside `useTransition`. Do **not** use `useSearchParams()`.
   Prototype hash tabs (`#approve`) become `?tab=approve` (see `adminRoutes`).
7. **Paging and filtering of big lists happen on the server** (pass `q`, `status`, `page` to the seam); the seam returns `{ rows, total }`.
8. **Dates**: never call `Date.now()` / `Math.random()` while a component renders (lint blocks it). Take `now` as a prop from the server page
   (`currentTime()`), or create it inside an event handler.
9. **States** from the prototype and PRD are part of the screen: `loading.tsx` (skeleton shaped like the page; copy the prototype's
   skeleton layout), empty state (`EmptyState`), not found (`notFound()`), error (the shared `(panel)/error.tsx` handles thrown errors).
10. **Navigation**: link straight to the next page's route. No `alert()`, no "coming soon", no dead buttons.
11. **Role-aware UI**: hide action buttons when `canEdit` is false (Viewer / Reviewer read-only parts). The server action refuses anyway.

## 5. Writing the code (required)

- **Comments explain what each block does and why**, in plain short sentences: file purpose (top comment with the PRD screen id and the
  prototype file), components and props, state, handlers, conditions, validation rules. Do not comment the obvious.
- **Security**: no secrets, tokens or real personal data. Render user text as text (React escapes it). Never use `dangerouslySetInnerHTML`.
  Links from data go through `safeHttpsUrl`. Limit input lengths (`maxLength`) and say in a comment that the server repeats each check.
  No `localStorage` for data (the server is the source of truth). Never log passwords, codes or tokens.
- **No `any`**, no `@ts-ignore`, no `eslint-disable` without a reason. Split a file when it passes about 400 lines.
- **Accessibility**: every input has a label; errors tied with `aria-describedby`; icons via `Icon` (aria-hidden); tap targets ≥ 44 px;
  one `h1` per page, headings in order; pop-ups use `Modal`; tabs use `Tabs`; colour is never the only signal.
- **Responsive**: one file for phone, tablet and desktop, like the prototype (website = table, mobile = stacked cards where the prototype does so).
  Pages with footer tabs already get bottom space from the shell; a fixed mobile action bar must sit above the tabs (`bottom-16`).

## 6. Matching the prototype

Port the **look, copy, spacing, states and behaviour** of the prototype page: same wording, same Material Symbols icons.
Drop the Tailwind CDN, `theme.js`, inline `<script>` (rewrite as React), and all demo parts.
Tailwind v4 changes: `bg-gradient-to-*` → `bg-linear-to-*`, `outline-none` → `outline-hidden`, `flex-shrink-0` → `shrink-0`,
bare `border` needs a colour (`border-border-subtle`), `!hidden` → `hidden!`.
All prototype colour / type tokens exist in `src/app/globals.css` (`bg-amber-bg`, `text-green-text`, `bg-primary-soft`, `text-link`...).
The prototype's `motion.js` effects are already global (page fade, pop-ups, alerts, button press, reduce motion). For rows/cards that fade up,
use `animate-up`.

## 7. What you may and may not touch

- Create files **only** in the folders your task names: `src/app/(panel)/<feature>/…`, `src/components/<feature>/…`, `src/lib/<feature>.ts`.
- **Do not edit** shared files: `src/components/ui/*`, `src/components/shell/*`, `src/components/auth/*` (unless your task owns it),
  `src/lib/*.ts`, `src/lib/auth/*`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/(panel)/layout.tsx`, `src/proxy.ts`,
  `next.config.ts`, `package.json`. If you need a change there, list it in your report and work around it locally.
- **Do not install packages.** Do not start a dev server or run `next build` (several people work here at once).

## 8. Checks before you report

```
npx tsc --noEmit                                  # fix errors in YOUR files
npx eslint "src/app/(panel)/<your folders>" src/components/<your folders> src/lib/<your files>
```

Then re-read each file once for: missing comments, `.html` links, hand-typed addresses, `alert(`, `any`, `Date.now()` in render,
demo data, missing server-side validation or role check in actions.

## 9. Final report (short)

1. Files created. 2. Screens done, and anything in the prototype deliberately not ported (and why).
3. Changes needed in shared files. 4. Prototype vs PRD contradictions found.
