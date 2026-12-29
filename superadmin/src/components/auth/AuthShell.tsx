/**
 * The frame of every sign-in and system page (no panel menu, no bell, no avatar, no footer).
 * Prototype: `code/superadmin/login.html` and the other public card pages.
 *
 * Layout (same on website and mobile): the AECO Collective logo centred above one white
 * card; the card is full width on phones and 440px wide on larger screens.
 *
 * Also exports:
 *  - `AuthStatus`     the centred "icon + heading + text + action" content used by result and
 *                     system pages (Check your email, Password updated, Link expired, No access...).
 *  - `AuthLinkButton` the full-width link styled as a button (blue, or blue outline) used for
 *                     "Go to login", "Back to login", "Go to dashboard".
 *
 * Server Component (no state); client forms are passed in as children.
 */
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
// Field and code-box styles for these pages only (see the file for why).

export function AuthShell({
  children,
  labelledBy,
  background = "surface",
}: {
  children: ReactNode;
  /** Id of the card's heading, so screen readers name the card region. */
  labelledBy?: string;
  /** "soft" = the light blue page background of the Session expired screen. */
  background?: "surface" | "soft";
}) {
  return (
    // Safe-area padding keeps the content clear of a phone notch.
    <div
      className={`auth-shell min-h-screen flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ${
        background === "soft" ? "bg-surface-container-low" : "bg-surface"
      }`}
    >
      <main className="flex-1 flex justify-center items-center px-4 py-8">
        <div className="w-full max-w-[440px] flex flex-col items-center gap-6">
          <BrandMark />
          <section
            aria-labelledby={labelledBy}
            className="w-full bg-surface-card rounded-xl border border-border-subtle shadow-sm p-6 sm:p-8 animate-up"
          >
            {children}
          </section>
        </div>
      </main>
    </div>
  );
}

/** Static logo: gradient tile with the building mark, then the product name. Not a link (prototype). */
function BrandMark() {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <span className="w-10 h-10 rounded-lg bg-linear-to-br from-gradient-start to-gradient-end flex items-center justify-center shadow-sm">
        <svg
          className="w-5 h-5 text-on-primary"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M3 21h18" />
          <path d="M5 21V7l8-4v18" />
          <path d="M19 21V11l-6-4" />
          <path d="M9 9v.01" />
          <path d="M9 13v.01" />
          <path d="M9 17v.01" />
        </svg>
      </span>
      <span className="text-headline-sm text-primary-container tracking-tight">AECO Collective</span>
    </div>
  );
}

/** The heading and text block at the top of a form card ("Super Admin login" + one line under it). */
export function AuthHeading({ id, title, children }: { id?: string; title: string; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-1">
      <h1 id={id} className="text-headline-sm sm:text-headline-md text-text-heading">
        {title}
      </h1>
      {children && <p className="text-body-md text-on-surface-variant">{children}</p>}
    </header>
  );
}

/** Colours of the round icon on a result / system card. */
const STATUS_TONE = {
  primary: "bg-primary-soft text-primary-container", // neutral notice (mail sent, link expired, offline...)
  green: "bg-green-bg text-green-text", //               finished (password updated)
} as const;

/**
 * Centred result / system content: round icon, the page's h1, one line of text, then the
 * action(s). `aria-live` is on so a result that replaces a form is read out.
 */
export function AuthStatus({
  id,
  icon,
  tone = "primary",
  title,
  children,
  actions,
}: {
  /** Id of the h1 (pass the same id to `AuthShell labelledBy`). */
  id?: string;
  /** Material Symbols name, e.g. "mail", "link_off". */
  icon: string;
  tone?: keyof typeof STATUS_TONE;
  title: string;
  /** The explanation line under the heading. */
  children: ReactNode;
  /** Buttons / links under the text. */
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center gap-6" aria-live="polite">
      <span className={`w-12 h-12 rounded-full flex items-center justify-center ${STATUS_TONE[tone]}`}>
        <Icon name={icon} size={24} />
      </span>
      <div className="flex flex-col gap-1">
        <h1 id={id} className="text-headline-sm sm:text-headline-md text-text-heading">
          {title}
        </h1>
        <p className="text-body-md text-on-surface-variant">{children}</p>
      </div>
      {actions}
    </div>
  );
}

/**
 * A full-width link that looks like the card's main button (48px tall, easy to tap).
 *   solid   blue button ("Go to login" after a password change, "Log in")
 *   outline blue border, white inside ("Back to login" after a reset link is sent)
 */
export function AuthLinkButton({
  variant = "solid",
  className = "",
  ...rest
}: ComponentProps<typeof Link> & { variant?: "solid" | "outline" }) {
  const look =
    variant === "solid"
      ? "bg-primary-container hover:bg-primary-hover text-on-primary"
      : "border border-primary-container text-primary-container hover:bg-primary-soft";
  return (
    <Link
      className={`w-full h-12 rounded-lg text-label-md flex items-center justify-center transition-colors ${look} ${className}`}
      {...rest}
    />
  );
}

/** The small text link under a form ("Back to login"), centred like the prototype. */
export function AuthTextLink({ className = "", ...rest }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={`self-center inline-flex items-center min-h-11 text-label-md text-link hover:underline ${className}`}
      {...rest}
    />
  );
}
