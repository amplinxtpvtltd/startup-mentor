import Link from "next/link";
import type { ReactNode } from "react";
import { AuthScene } from "@/components/motion/SiteScene";
import { LEGAL_PATHS } from "@/lib/auth/routes";
import { ROLE_LABEL, type Role } from "@/lib/auth/role";

/**
 * The frame around every auth screen (login, signup, code checks, forgot password):
 * brand header on top, a centred card, and the legal links at the bottom.
 *
 * Phones: the card is flat on the page background.
 * Tablet / desktop: a white raised card with a blue-to-green line on top.
 *
 * `role` adds a small "Mentor" / "Startup" badge next to the brand name so people
 * always know which portal they are in. `width` is the card width: "md" = 440px
 * (login, code screens), "lg" = 480px (signup forms).
 */
export function AuthShell({
  children,
  role,
  width = "md",
}: {
  children: ReactNode;
  role?: Role;
  width?: "md" | "lg";
}) {
  return (
    <>
      <AuthScene longPage={width === "lg"} />
      <main className="flex-1 flex justify-center items-start sm:items-center px-6 sm:px-4 pt-6 pb-8 sm:py-10">
        <div className={`w-full ${width === "lg" ? "max-w-[480px]" : "max-w-[440px]"} flex flex-col items-center`}>
          <BrandHeader role={role} />
          <section className="m-card w-full relative sm:bg-surface-card sm:rounded-xl sm:p-10 sm:shadow-lg sm:shadow-primary/5 sm:overflow-hidden">
            <div
              aria-hidden="true"
              className="hidden sm:block absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end"
            />
            {children}
          </section>
        </div>
      </main>
      <LegalFooter />
    </>
  );
}

/** Logo mark, "AECO Collective" and the AmpliNxt line. Shows a role badge when `role` is given. */
function BrandHeader({ role }: { role?: Role }) {
  return (
    <header className="m-brand flex items-center gap-3 mb-6 sm:mb-8 select-none">
      <div className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl sm:rounded-lg bg-linear-to-br from-primary to-primary-container flex items-center justify-center shadow-sm">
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
      </div>
      <div>
        <span className="flex items-center gap-2">
          <span className="text-headline-sm text-text-heading tracking-tight leading-tight">AECO Collective</span>
          {role === "mentor" && (
            <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary text-label-sm uppercase tracking-wider">
              {ROLE_LABEL[role]}
            </span>
          )}
        </span>
        <span className="text-label-sm uppercase tracking-widest text-secondary block">AmpliNxt ConTech Foundry</span>
      </div>
    </header>
  );
}

/** Privacy, Terms and Support links under the card. */
function LegalFooter() {
  const links = [
    { href: LEGAL_PATHS.privacy, label: "Privacy Policy" },
    { href: LEGAL_PATHS.terms, label: "Terms of Service" },
    { href: LEGAL_PATHS.support, label: "Platform Support" },
  ];
  return (
    <footer className="w-full py-4 flex flex-wrap justify-center items-center gap-3 sm:gap-6 text-on-surface-variant text-label-sm">
      {links.map((link, index) => (
        <span key={link.href} className="flex items-center gap-3 sm:gap-6">
          {index > 0 && (
            <span className="text-outline-variant" aria-hidden="true">
              •
            </span>
          )}
          <Link href={link.href} prefetch={false} className="hover:text-on-surface transition-colors">
            {link.label}
          </Link>
        </span>
      ))}
    </footer>
  );
}

/**
 * The light band at the bottom of the card ("New here? Register your Startup").
 * On phones it is plain text; on desktop it fills the card's bottom edge.
 */
export function CardBand({ children }: { children: ReactNode }) {
  return (
    <div className="mt-6 sm:mt-8 py-3 sm:py-4 text-center sm:bg-surface-container-low/60 sm:-mx-10 sm:-mb-10">
      {children}
    </div>
  );
}

/** Round icon above a screen title (mail, phone, lock...). */
export function HeroIcon({ children }: { children: ReactNode }) {
  return (
    <div className="w-16 h-16 rounded-full bg-surface-container-low flex items-center justify-center mx-auto mb-4 shadow-sm">
      {children}
    </div>
  );
}

/** Screen title with an optional grey line under it. */
export function ScreenTitle({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="text-center mb-6">
      <h1 className="text-headline-md text-text-heading mb-1.5">{title}</h1>
      {children && <p className="text-body-md text-text-caption">{children}</p>}
    </div>
  );
}
