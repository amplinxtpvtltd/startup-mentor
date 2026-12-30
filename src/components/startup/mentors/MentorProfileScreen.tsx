"use client";

import Link from "next/link";
import { FlyingAvatar } from "@/components/motion/FlyingAvatar";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";
import { useStartupSession } from "@/lib/portal/session-context";
import type { MentorProfileData } from "@/lib/startup/mentors";
import { ModelBadge, initials } from "./parts";

const Breadcrumb = ({ name }: { name: string }) => (
  <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-label-md">
    <Link href={startupRoutes.mentors} className="text-text-caption hover:text-primary-container flex items-center gap-1">
      <Icon name="arrow_back" size={18} />
      Mentors
    </Link>
    <span className="text-text-caption" aria-hidden="true">
      /
    </span>
    <span className="text-text-heading" aria-current="page">
      {name}
    </span>
  </nav>
);

/** Domain names as small pills (reads from the mentor's list). */
const DomainPill = ({ name }: { name: string }) => (
  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary-container/40 text-secondary text-label-md">
    <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-secondary" />
    {name}
  </span>
);

/**
 * One mentor's profile (Startup PRD S-14): header, About, Expertise, Innovation domains, the
 * mentorship agreement terms, and a "Request a session" card (sticky on wide screens, a fixed bar
 * at the bottom on phones). Opens when the startup is ONBOARDED.
 *
 * The startup asks for a SESSION straight away; the button opens the Request session pop-up on the
 * sessions page with this mentor chosen. If AmpliNxt already connected the startup to this mentor,
 * a "Connected" pill shows. Contact details are never shown.
 */
export function MentorProfileScreen({ data }: { data: MentorProfileData }) {
  const { access } = useStartupSession();
  const { mentor } = data;
  const connection = data.connection; // set by the server once AmpliNxt has connected this startup to the mentor
  const requestUrl = `${startupRoutes.sessions}?request=${encodeURIComponent(mentor.id)}`;

  const requestLink = (className = "") => (
    <Link href={requestUrl} className={`w-full h-11 px-4 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-2 shadow-sm ${className}`}>
      <Icon name="calendar_month" size={18} />
      Request session
    </Link>
  );

  if (access !== "ONBOARDED") {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="max-w-6xl mx-auto flex flex-col gap-5 sm:gap-6">
          <Breadcrumb name="Profile" />
          <section className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-6 sm:p-10 text-center flex flex-col items-center">
            <span className="w-12 h-12 rounded-full bg-surface-card text-outline flex items-center justify-center mb-3">
              <Icon name="lock" size={24} />
            </span>
            <h2 className="text-title text-text-heading">Mentors open after onboarding</h2>
            <Link href={startupRoutes.dashboard} className="mt-4 h-11 px-5 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center gap-2">
              Back to dashboard
            </Link>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8" style={{ paddingBottom: "max(6rem, env(safe-area-inset-bottom, 0px))" }}>
      <div className="max-w-6xl mx-auto flex flex-col gap-5 sm:gap-6">
        <Breadcrumb name={mentor.name} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Left: profile sections */}
          <div className="lg:col-span-8 flex flex-col gap-5">
            <article className="relative bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 sm:p-6 overflow-hidden">
              <span aria-hidden="true" className="absolute top-0 inset-x-0 h-1.5 bg-linear-to-r from-gradient-start to-gradient-end" />
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5 text-center sm:text-left">
                <FlyingAvatar id={`mentor-${mentor.id}`} className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-surface-container text-primary-container text-headline-lg flex items-center justify-center shrink-0">{initials(mentor.name)}</FlyingAvatar>
                <div className="min-w-0 flex-1">
                  <h1 className="text-headline-md sm:text-headline-lg text-text-heading">{mentor.name}</h1>
                  <p className="text-body-md text-text-caption mt-0.5">
                    {mentor.title} · {mentor.years} years experience
                  </p>
                  <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-3">
                    <ModelBadge model={mentor.model} />
                    {/* Hours are no longer asked from new mentors: shown only when saved earlier */}
                    {mentor.hours > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low text-primary-container text-label-sm">
                        <Icon name="schedule" size={14} />
                        Available {mentor.hours} hrs/month
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </article>

            <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 sm:p-6" aria-labelledby="about-h">
              <h2 id="about-h" className="text-headline-sm text-text-heading flex items-center gap-2 mb-2">
                <Icon name="badge" className="text-primary-container" size={24} />
                About
              </h2>
              <p className="text-body-lg text-on-surface-variant">{mentor.bio}</p>
            </section>

            <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 sm:p-6" aria-labelledby="exp-h">
              <h2 id="exp-h" className="text-headline-sm text-text-heading flex items-center gap-2 mb-3">
                <Icon name="architecture" className="text-primary-container" size={24} />
                Expertise
              </h2>
              <div className="flex flex-wrap gap-2">
                {mentor.skills.map((skill) => (
                  <span key={skill} className="px-3 py-1.5 rounded-lg bg-surface-container text-primary-container text-label-md">
                    {skill}
                  </span>
                ))}
              </div>
            </section>

            <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 sm:p-6" aria-labelledby="dom-h">
              <h2 id="dom-h" className="text-headline-sm text-text-heading flex items-center gap-2 mb-3">
                <Icon name="domain" className="text-primary-container" size={24} />
                Innovation domains
              </h2>
              <div className="flex flex-wrap gap-2">
                {mentor.domains.map((domain) => (
                  <DomainPill key={domain} name={domain} />
                ))}
              </div>
            </section>

            <section className="rounded-xl border-2 border-border-subtle bg-surface-container-low p-5 sm:p-6" aria-labelledby="terms-h">
              <h2 id="terms-h" className="text-headline-sm text-text-heading flex items-center gap-2">
                <Icon name="gavel" className="text-primary-container" size={24} />
                Mentorship agreement terms
              </h2>
              <ul className="mt-3 flex flex-col gap-2.5">
                {data.terms.map((term) => (
                  <li key={term} className="flex items-start gap-2.5 text-body-md text-on-surface">
                    <Icon name="check_circle" size={18} className="text-primary-container shrink-0 mt-0.5" />
                    <span>{term}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Right: request card (sticky on wide screens) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 bg-surface-card rounded-xl border border-border-subtle shadow-md p-5 sm:p-6" aria-labelledby="req-h">
            <h2 id="req-h" className="text-headline-sm text-text-heading">
              Request a session
            </h2>
            <div className="mt-3" aria-live="polite">
              {connection?.status === "accepted" && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-label-sm bg-status-success/10 text-status-success">
                  <Icon name="check_circle" size={16} />
                  Connected
                </span>
              )}
              <p className={`text-body-md text-text-caption${connection ? " mt-3" : ""}`}>
                Tell AmpliNxt what you want to discuss with {mentor.name.split(" ")[0]}. AmpliNxt reviews every request and sets the date, time and meeting link.
              </p>
              <p className="flex items-start gap-2 text-body-sm text-text-caption mt-3">
                <Icon name="info" size={16} className="shrink-0" />
                If this is your first session with this mentor, AmpliNxt assigns the mentor when it accepts.
              </p>
              {requestLink("mt-4")}
              {connection && (
                <Link href={`${startupRoutes.mentors}#my`} className="mt-3 block text-center text-label-md text-primary-container hover:underline">
                  Go to My mentors
                </Link>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Phones: the main action stays fixed at the bottom (wide screens use the sticky card) */}
      <div data-print="hide" className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface-card/95 backdrop-blur border-t border-border-subtle px-4 pt-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}>
        {requestLink()}
      </div>
    </div>
  );
}
