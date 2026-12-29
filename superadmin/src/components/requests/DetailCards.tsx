/**
 * Building blocks of the request detail page (SA-02; prototype `request-detail.html`):
 * white cards with a real heading, a person row (initials circle + name + grey line),
 * the startup's one-page profile, primary contact, mentor capacity bar, investor card.
 *
 * No hooks: plain presentational parts. All text is rendered as text (React escapes it).
 * Contact details (email, phone) are shown because only AmpliNxt roles can open this page
 * (PRD §3: never shared between startups, mentors and investors).
 */
import type { ReactNode } from "react";
import type { Capacity, InvestorSummary, MentorSummary, PrimaryContact, StartupProfile } from "@/lib/requests";
import { capacityText } from "./rules";
import { initialsOf } from "@/lib/format";

/** White card with a heading; `title` also names the section for screen readers. */
export function DetailCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col gap-3">
      <h2 className="text-title text-text-heading">{title}</h2>
      {children}
    </section>
  );
}

/** Initials circle + name + one grey line. */
export function Person({ name, line }: { name: string; line?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="w-11 h-11 rounded-full bg-primary-container text-on-primary text-label-md flex items-center justify-center shrink-0">
        {initialsOf(name)}
      </span>
      <div className="min-w-0">
        <p className="text-title text-text-heading">{name}</p>
        {line && <p className="text-body-sm text-on-surface-variant">{line}</p>}
      </div>
    </div>
  );
}

/** Grey chips (focus areas). */
export function Chips({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span key={item} className="px-2.5 py-1 rounded-full bg-grey-bg text-grey-text text-label-sm">
          {item}
        </span>
      ))}
    </div>
  );
}

/** Grey helper line, optionally in its own white box (right column notes). */
export function Note({ children, boxed = false }: { children: ReactNode; boxed?: boolean }) {
  const text = <p className="text-body-sm text-on-surface-variant">{children}</p>;
  return boxed ? <div className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5">{text}</div> : text;
}

/**
 * The startup's one-page profile as label / value rows (website: label left; mobile: label
 * above the value). Empty fields are left out.
 */
function ProfileRows({ startup }: { startup: StartupProfile }) {
  const rows: [string, string | null][] = [
    ["Tagline", startup.tagline],
    ["Problem", startup.problem],
    ["Solution", startup.solution],
    ["Customers", startup.customers],
    ["Traction", startup.traction],
  ];
  const filled = rows.filter((row): row is [string, string] => !!row[1]);
  if (filled.length === 0) return null;
  return (
    <dl className="divide-y divide-border-subtle border-t border-border-subtle">
      {filled.map(([label, value]) => (
        <div key={label} className="py-2.5 grid grid-cols-1 sm:grid-cols-4 gap-1 sm:gap-4">
          <dt className="text-label-sm text-text-caption">{label}</dt>
          <dd className="sm:col-span-3 text-body-md text-on-surface">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Startup card: name + summary line, and (optionally) the one-page profile. */
export function StartupCard({ startup, withProfile }: { startup: StartupProfile; withProfile: boolean }) {
  return (
    <DetailCard title="Startup">
      <Person name={startup.name} line={startup.summary} />
      {withProfile && <ProfileRows startup={startup} />}
    </DetailCard>
  );
}

/** The startup's primary contact (Startup Step 6): AmpliNxt only. */
export function ContactCard({ contact }: { contact: PrimaryContact }) {
  return (
    <DetailCard title="Primary contact (visible to AmpliNxt only)">
      <p className="text-body-md text-on-surface break-words">{[contact.name, contact.email, contact.phone].filter(Boolean).join(" · ")}</p>
    </DetailCard>
  );
}

/** Places left for a mentor (never below 0). */
export function placesLeft(capacity: Capacity): number {
  return Math.max(0, capacity.max - capacity.assigned);
}

/** True when the mentor has no places left. */
export function isFull(capacity: Capacity): boolean {
  return capacity.assigned >= capacity.max;
}

/** "2 of 5 startups · 3 places left" + progress bar. Full = amber "No places left". */
function CapacityBar({ capacity }: { capacity: Capacity }) {
  const left = placesLeft(capacity);
  const percent = capacity.max > 0 ? Math.min(100, Math.round((capacity.assigned / capacity.max) * 100)) : 100;
  return (
    <div className="flex flex-col gap-1.5 pt-3 border-t border-border-subtle">
      <div className="flex items-center justify-between">
        <span className="text-label-md text-text-heading">{capacityText(capacity.assigned, capacity.max)}</span>
        <span className={`text-body-sm ${left === 0 ? "text-amber-text" : "text-on-surface-variant"}`}>
          {left === 0 ? "No places left" : `${left} ${left === 1 ? "place" : "places"} left`}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Mentor capacity"
        aria-valuemin={0}
        aria-valuemax={capacity.max}
        aria-valuenow={capacity.assigned}
        className="w-full h-2 rounded-full bg-grey-bg overflow-hidden"
      >
        <div className="h-full rounded-full bg-primary-container" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/** Mentor card with the capacity bar (session and reschedule requests). */
export function MentorCard({ mentor }: { mentor: MentorSummary }) {
  return (
    <DetailCard title="Mentor">
      <Person name={mentor.name} line={mentor.title || undefined} />
      <CapacityBar capacity={mentor.capacity} />
    </DetailCard>
  );
}

/** Mentor card of an offer: capacity in one line under the name (prototype 7d). */
export function OfferMentorCard({ mentor }: { mentor: MentorSummary }) {
  const { assigned, max } = mentor.capacity;
  return (
    <DetailCard title="Mentor">
      <Person name={mentor.name} line={`Capacity ${assigned} of ${max} startups, ${placesLeft(mentor.capacity)} places left`} />
    </DetailCard>
  );
}

/** Investor card: name, firm and contact details (AmpliNxt only). */
export function InvestorCard({ investor }: { investor: InvestorSummary }) {
  return (
    <DetailCard title="Investor">
      <Person name={investor.name} line={investor.firm} />
      <p className="text-body-sm text-on-surface-variant pt-3 border-t border-border-subtle break-words">
        Contact (visible to AmpliNxt only): {[investor.email, investor.phone].filter(Boolean).join(" · ")}
      </p>
    </DetailCard>
  );
}
