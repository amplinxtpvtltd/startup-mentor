import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

/** The small drawings shown when a Mentor list is truly empty (Mentor PRD M-E11). Brand navy + teal, decorative. */
export type EmptyArt = "requests" | "sessions" | "startups" | "notifications";

const ART: Record<EmptyArt, ReactNode> = {
  // Envelope with a "+": nothing assigned yet.
  requests: (
    <>
      <rect fill="#d7e2ff" height="32" rx="6" width="44" x="10" y="18" />
      <path d="M10 24C10 20.69 12.69 18 16 18H48C51.31 18 54 20.69 54 24V28L32 40L10 28V24Z" fill="#003068" />
      <circle cx="48" cy="18" fill="#216772" r="7" />
      <path d="M45 18H51M48 15V21" stroke="#fff" strokeLinecap="round" strokeWidth="2" />
      <rect fill="#90b7ff" height="3" rx="1.5" width="24" x="20" y="42" />
    </>
  ),
  // Calendar with a clock: nothing scheduled.
  sessions: (
    <>
      <rect fill="#d7e2ff" height="36" rx="6" width="40" x="12" y="16" />
      <rect fill="#003068" height="12" rx="6" width="40" x="12" y="16" />
      <rect fill="#216772" height="9" rx="2" width="4" x="20" y="11" />
      <rect fill="#216772" height="9" rx="2" width="4" x="40" y="11" />
      <circle cx="32" cy="39" fill="#a9eaf7" r="7" />
      <path d="M32 35.5V39L34.5 40.5" stroke="#216772" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </>
  ),
  // Rocket: no startups yet.
  startups: (
    <>
      <path d="M32 10C32 10 44 18 44 34L38 42H26L20 34C20 18 32 10 32 10Z" fill="#003068" />
      <circle cx="32" cy="26" fill="#a9eaf7" r="4.5" />
      <path d="M20 34L14 40V45L23 41" fill="#216772" />
      <path d="M44 34L50 40V45L41 41" fill="#216772" />
      <path d="M28 45L32 54L36 45H28Z" fill="#f8a33d" />
    </>
  ),
  // Bell with a tick: all caught up.
  notifications: (
    <>
      <path d="M32 14C24.27 14 18 20.27 18 28V37L14 42V44H50V42L46 37V28C46 20.27 39.73 14 32 14Z" fill="#d7e2ff" />
      <path d="M28 46C28 48.21 29.79 50 32 50C34.21 50 36 48.21 36 46H28Z" fill="#003068" />
      <circle cx="44" cy="20" fill="#216772" r="8" />
      <path d="M40.5 20L43 22.5L47.5 17.5" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </>
  ),
};

/**
 * What a Mentor list shows when it has nothing to show.
 * `art` puts a drawing in a big circle (a list that is truly empty); without it a small icon is used
 * (for example "no startup matches your search"). `children` is the area under the text (links, buttons).
 */
export function MentorEmpty({ art, icon, title, text, children }: { art?: EmptyArt; icon: string; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="bg-surface-card rounded-xl shadow-sm px-6 py-12 flex flex-col items-center text-center">
      {art ? (
        <div aria-hidden="true" className="w-24 h-24 rounded-full bg-surface-container-low flex items-center justify-center mb-4">
          <svg className="w-16 h-16" fill="none" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
            {ART[art]}
          </svg>
        </div>
      ) : (
        <span className="w-14 h-14 rounded-full bg-surface-container-low text-secondary flex items-center justify-center mb-3">
          <Icon name={icon} size={28} />
        </span>
      )}
      <h2 className="text-title text-text-heading">{title}</h2>
      <p className="text-body-md text-text-caption mt-1 max-w-sm">{text}</p>
      {children}
    </div>
  );
}
