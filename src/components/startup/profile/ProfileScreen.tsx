"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatDate } from "@/lib/datetime";
import { startupRoutes } from "@/lib/portal/routes";
import { displayHost, safeHttpsUrl } from "@/lib/safeUrl";
import { CATEGORIES, DOMAINS, FUNDING, STAGES, TEAM_SIZES } from "@/lib/startup/options";
import type { ProfileData } from "@/lib/startup/profile";
import { useDemoProfile } from "@/demo/startup/useDemoProfile"; // PROTOTYPE ONLY – remove before release
import styles from "./profile.module.css";

/** Two letters from a name: first and last word ("Priya Sharma" -> "PS"). */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase();
}

/** One section block of the profile (icon tile + heading + body). */
function Section({ icon, tone, title, children }: { icon: string; tone: string; title: string; children: ReactNode }) {
  return (
    <section className={`${styles.avoidBreak} p-4 rounded-xl bg-surface-container-low`}>
      <h3 className="flex items-center gap-2 text-label-md uppercase tracking-wider text-text-heading">
        <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${tone}`}>
          <Icon name={icon} size={18} />
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

const Text = ({ children }: { children: string }) => <p className="text-body-md text-on-surface-variant mt-2 pl-9">{children || "Not provided"}</p>;

/**
 * The startup's one-page profile (Startup PRD S-17). Mentors and investors see this.
 * Made from the registration answers. "Download PDF" opens the browser's print dialog
 * (Save as PDF) and prints only the card (see profile.module.css).
 *
 * Only https links are shown as links, so a "javascript:" address can never be clicked.
 * If key edits are waiting for approval, an amber banner lists them; the profile keeps
 * the current values until AmpliNxt approves.
 */
export function ProfileScreen({ data }: { data: ProfileData }) {
  const { profile, pending, savedAt } = useDemoProfile(data); // PROTOTYPE ONLY – remove before release (production: `data` alone)
  const website = safeHttpsUrl(profile.website);
  const linkedin = safeHttpsUrl(profile.linkedin);
  const place = [profile.hqCity, profile.hqState].filter(Boolean).join(", ");

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8" style={{ paddingBottom: "max(2rem, env(safe-area-inset-bottom, 0px))" }}>
      <div className="max-w-6xl mx-auto flex flex-col gap-5 sm:gap-6">
        {/* 1. Page header: title + Download PDF + Edit profile */}
        <section className="no-print flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-headline-md sm:text-headline-lg text-text-heading">Startup profile</h1>
            <p className="text-body-md text-text-caption mt-1">Your one-page profile, made from your application. Mentors and investors see this.</p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-11 px-4 rounded-lg bg-surface-card border border-border-subtle text-primary-container text-label-md hover:bg-surface-container-low flex items-center gap-2"
            >
              <Icon name="download" size={18} />
              Download PDF
            </button>
            <Link href={startupRoutes.profileEdit} className="h-11 px-4 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center gap-2 shadow-sm">
              <Icon name="edit" size={18} />
              Edit profile
            </Link>
          </div>
        </section>

        {/* Key edits waiting for AmpliNxt (set by Profile edit) */}
        {pending.length > 0 && (
          <section role="status" className="no-print p-4 rounded-xl bg-warning-container/60 border border-status-warning/30 flex items-start gap-3">
            <Icon name="schedule" className="text-status-warning shrink-0" size={24} />
            <div className="min-w-0">
              <p className="text-label-md text-text-heading">
                {pending.length} {pending.length === 1 ? "change" : "changes"} waiting for AmpliNxt approval
              </p>
              <ul className="mt-1 text-body-sm text-on-surface-variant list-disc pl-4">
                {pending.map((change) => (
                  <li key={change.key}>
                    {change.field}: {change.from} → {change.to}
                  </li>
                ))}
              </ul>
              <p className="text-body-sm text-text-caption mt-1">Your profile shows the current values until AmpliNxt approves.</p>
            </div>
          </section>
        )}

        {/* 2. One-page profile card (this is what prints) */}
        <article className={`${styles.card} relative bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-hidden`}>
          <span aria-hidden="true" className="block h-1.5 bg-linear-to-r from-gradient-start to-gradient-end" />

          {/* Header: monogram, name, chips, location / founded / links */}
          <header className="px-5 sm:px-8 py-6 bg-surface-container-low/50 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
            <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-primary-container text-on-primary text-headline-md flex items-center justify-center shrink-0">{initials(profile.name || "Startup name")}</span>
            <div className="min-w-0 flex-1">
              <h2 className="text-headline-md text-text-heading">{profile.name || "Startup name"}</h2>
              <div className="flex flex-wrap gap-2 mt-2">
                {STAGES[profile.stage] && <span className="px-2.5 py-0.5 rounded-full text-label-sm bg-status-success/10 text-status-success">{STAGES[profile.stage]}</span>}
                {CATEGORIES[profile.category] && <span className="px-2.5 py-0.5 rounded-full text-label-sm bg-surface-container-high text-primary-container">{CATEGORIES[profile.category]}</span>}
                {FUNDING[profile.funding] && <span className="px-2.5 py-0.5 rounded-full text-label-sm bg-secondary-container/50 text-secondary">{FUNDING[profile.funding]}</span>}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-body-sm text-text-caption">
                {place && (
                  <span className="inline-flex items-center gap-1 text-on-surface-variant">
                    <Icon name="location_on" size={16} />
                    {place}
                  </span>
                )}
                {profile.foundedYear && (
                  <span className="inline-flex items-center gap-1 text-on-surface-variant">
                    <Icon name="calendar_today" size={16} />
                    Founded {profile.foundedYear === "before-2000" ? "before 2000" : profile.foundedYear}
                  </span>
                )}
                {website && (
                  <a href={website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary-container hover:underline">
                    <Icon name="language" size={16} />
                    {displayHost(website)}
                  </a>
                )}
                {linkedin && (
                  <a href={linkedin} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary-container hover:underline">
                    <Icon name="link" size={16} />
                    LinkedIn
                  </a>
                )}
              </div>
            </div>
          </header>

          <div className={`${styles.twoCol} px-5 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-2 gap-6`}>
            {/* Left: the business */}
            <div className="flex flex-col gap-4">
              <Section icon="report_problem" tone="bg-error-container text-status-error" title="Problem">
                <Text>{profile.problem}</Text>
              </Section>
              <Section icon="lightbulb" tone="bg-secondary-container/60 text-secondary" title="Solution">
                <Text>{profile.solution}</Text>
              </Section>
              <Section icon="apartment" tone="bg-surface-container-high text-primary-container" title="Target audience">
                <Text>{profile.customer}</Text>
              </Section>
              {profile.competitors.some((c) => c.trim()) && (
                <Section icon="compare_arrows" tone="bg-surface-container text-on-surface-variant" title="Alternatives today">
                  <div className="flex flex-wrap gap-1.5 mt-2 pl-9">
                    {profile.competitors
                      .filter((c) => c.trim())
                      .map((c) => (
                        <span key={c} className="px-2 py-0.5 rounded bg-surface-card text-label-sm text-on-surface-variant">
                          {c.trim()}
                        </span>
                      ))}
                  </div>
                </Section>
              )}
            </div>

            {/* Right: model, traction, team */}
            <div className="flex flex-col gap-4">
              <Section icon="payments" tone="bg-warning-container text-status-warning" title="Business model">
                <Text>{profile.model}</Text>
              </Section>
              <Section icon="trending_up" tone="bg-status-success/10 text-status-success" title="Traction">
                <Text>{profile.traction}</Text>
              </Section>
              <Section icon="group" tone="bg-surface-container-high text-primary-container" title="Founders">
                {/* One per row where the column is narrow, so names do not get cut */}
                <div className={`${styles.oneCol} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2 gap-2 mt-2 pl-9`}>
                  {profile.founders
                    .filter((f) => f.name.trim())
                    .map((founder) => {
                      const link = safeHttpsUrl(founder.linkedin);
                      return (
                        <div key={founder.name} className="flex items-center gap-3 p-2.5 rounded-lg bg-surface-card">
                          <span className="w-10 h-10 rounded-full bg-surface-container text-primary-container text-label-md flex items-center justify-center shrink-0">{initials(founder.name)}</span>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 text-label-md text-text-heading">
                              <span className="truncate">{founder.name.trim()}</span>
                              {link && (
                                <a href={link} target="_blank" rel="noopener noreferrer" className="text-primary-container hover:underline text-body-sm no-print">
                                  LinkedIn
                                </a>
                              )}
                            </p>
                            <p className="text-body-sm text-text-caption truncate">{founder.role.trim()}</p>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </Section>
              <Section icon="badge" tone="bg-surface-container text-primary-container" title="Team">
                <div className="flex flex-col gap-1.5 mt-2 pl-9">
                  <p className="text-label-md text-text-heading">{TEAM_SIZES[profile.teamSize] ?? "Team size not provided"}</p>
                  {profile.members
                    .filter((m) => m.name.trim())
                    .map((m) => (
                      <p key={m.name} className="text-body-sm text-on-surface-variant">
                        {m.name.trim()}
                        {m.role.trim() ? ` · ${m.role.trim()}` : ""}
                      </p>
                    ))}
                </div>
              </Section>
            </div>
          </div>

          {/* Innovation domains */}
          <div className="px-5 sm:px-8 pb-6">
            <p className="text-label-sm uppercase tracking-wider text-text-caption mb-2">Innovation domains</p>
            <div className="flex flex-wrap gap-2">
              {profile.domains
                .filter((d) => DOMAINS[d])
                .map((d) => (
                  <span key={d} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/40 text-secondary text-label-md">
                    <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-secondary" />
                    {DOMAINS[d]}
                  </span>
                ))}
            </div>
          </div>

          <footer className="px-5 sm:px-8 py-3 bg-surface-container-low/60 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-body-sm text-text-caption">
            <span>AECO Collective · AmpliNxt ConTech Foundry</span>
            <span>
              Reference ID {data.refId} · Updated {formatDate(savedAt ?? data.preparedAt)}
            </span>
          </footer>
        </article>
      </div>
    </div>
  );
}

