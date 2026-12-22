import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { loginPath } from "@/lib/auth/routes";
import { BrandMark } from "@/components/ui/BrandMark";

/**
 * The page frame for the invitation states "expired" and "already used" (no portal shell): the brand header
 * and one centred card with an illustration, a heading, a line of text and the actions (children).
 */
export function InviteStatusPage({ illustration, title, text, children }: { illustration: ReactNode; title: string; text: string; children: ReactNode }) {
  return (
    <div data-portal="mentor" className="flex-1 flex flex-col sm:bg-surface-container-low" style={{ paddingTop: "env(safe-area-inset-top, 0px)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <header className="w-full px-4 sm:px-8 py-5 flex items-center justify-center sm:justify-start">
        <Link href={loginPath("mentor")} className="flex items-center gap-3 select-none">
          <BrandMark size={40} />
          <span className="text-headline-sm text-text-heading tracking-tight">AECO Collective</span>
          <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary text-label-sm uppercase tracking-wider">Mentor</span>
        </Link>
      </header>
      <main className="flex-1 w-full px-4 sm:px-8 pt-4 pb-10 flex items-start sm:items-center justify-center">
        {/* Card: flat on phones, raised on larger screens (same as the login card) */}
        <section className="relative w-full max-w-md bg-surface-card rounded-xl shadow-sm sm:shadow-lg sm:shadow-primary/5 px-6 py-8 sm:p-10 flex flex-col items-center text-center overflow-hidden">
          <div className="hidden sm:block absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end" aria-hidden="true" />
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-surface-container-low flex items-center justify-center mb-6" aria-hidden="true">
            <svg className="w-16 h-16" fill="none" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
              {illustration}
            </svg>
          </div>
          <h1 className="text-headline-md text-text-heading mb-2">{title}</h1>
          <p className="text-body-lg text-on-surface-variant max-w-sm mb-8">{text}</p>
          {children}
        </section>
      </main>
    </div>
  );
}

/** Used by the "used" page: a link-button with an arrow. */
export function ArrowLinkButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="w-full h-11 px-6 rounded-lg bg-primary-container text-on-primary text-label-md inline-flex items-center justify-center gap-2 shadow-sm hover:bg-primary-hover">
      <span>{children}</span>
      <Icon name="arrow_forward" size={18} />
    </Link>
  );
}
