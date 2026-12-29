/**
 * Dashboard (SA-11, Superadmin PRD §6.1; prototype `dashboard.html`).
 *
 * Server Component: checks the role, loads the numbers, and renders five cards:
 * Pending actions · Alerts · Applications by status · Cohorts · Active mentors
 * (website: 2-column grid; mobile: stacked).
 *
 * Read-only for Reviewer and Viewer (PRD §4.2): links to sections the role cannot
 * open are left out, so nobody is sent to a "No access" page from here.
 */
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { canView, type AdminRole, type Section } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { getDashboard, type DashboardAlert, type PendingItem } from "@/lib/dashboard";
import { adminRoutes } from "@/lib/routes";
import { APPLICATION_STATUS, APPLICATION_STATUS_ORDER } from "@/lib/status";

export const metadata: Metadata = { title: "Dashboard" };

/** Words and target page for each "Pending actions" row. */
const PENDING_COPY: Record<PendingItem["area"], { text: (n: number) => string; link: string; href: string; section: Section }> = {
  requests: { text: (n) => `${n} ${n === 1 ? "request" : "requests"} waiting for a decision`, link: "Requests", href: adminRoutes.requests(), section: "requests" },
  applications: { text: (n) => `${n} ${n === 1 ? "item" : "items"} to review in Applications`, link: "Applications", href: adminRoutes.applications(), section: "applications" },
  mentor_approvals: { text: (n) => `${n} mentor ${n === 1 ? "approval" : "approvals"}`, link: "Mentors", href: adminRoutes.mentors("approve"), section: "users" },
  support: { text: (n) => `${n} support ${n === 1 ? "message" : "messages"} open`, link: "Support", href: adminRoutes.support, section: "support" },
};

export default async function DashboardPage() {
  const session = await requireSection("dashboard");
  const data = await getDashboard();
  const firstName = session.fullName.split(" ")[0] ?? "";
  const role = session.role;
  const pending = data.pending.filter((p) => p.count > 0);

  return (
    <div className="max-w-5xl">
      <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Dashboard</h1>
      <p className="text-body-md text-on-surface-variant mt-1 mb-6">Welcome back, {firstName}.</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 items-start">
        {/* Card 1: Pending actions — text left, link to the page right. */}
        <DashCard id="h-pending" title="Pending actions">
          {pending.length === 0 ? (
            <p className="text-body-md text-text-caption">Nothing is waiting for you.</p>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {pending.map((p) => {
                const copy = PENDING_COPY[p.area];
                return (
                  <Row key={p.area}>
                    <span className="text-body-md text-on-surface">{copy.text(p.count)}</span>
                    <SectionLink role={role} section={copy.section} href={copy.href}>
                      {copy.link}
                    </SectionLink>
                  </Row>
                );
              })}
            </ul>
          )}
        </DashCard>

        {/* Card 2: Alerts — amber row for a missing meeting link, plain bordered row otherwise. */}
        <DashCard id="h-alerts" title="Alerts">
          {data.alerts.length === 0 ? (
            <p className="text-body-md text-text-caption">No alerts right now.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {data.alerts.map((alert) => (
                <AlertRow key={alert.kind === "link_missing" ? alert.requestId : "email_failed"} alert={alert} role={role} />
              ))}
            </ul>
          )}
        </DashCard>

        {/* Card 3: Applications by status — label left, count right, PRD pipeline order. */}
        <DashCard
          id="h-status"
          title="Applications by status"
          action={
            <SectionLink role={role} section="applications" href={adminRoutes.applications()}>
              View applications
            </SectionLink>
          }
        >
          <ul className="divide-y divide-border-subtle">
            {APPLICATION_STATUS_ORDER.map((status) => (
              <Row key={status}>
                <span className="text-body-md text-on-surface">{APPLICATION_STATUS[status].label}</span>
                <span className="text-label-md text-text-heading tabular-nums">{data.byStatus[status] ?? 0}</span>
              </Row>
            ))}
          </ul>
        </DashCard>

        <div className="flex flex-col gap-4 lg:gap-6">
          {/* Card 4: Cohorts — "Cohort 3 · Default · 18 applications". */}
          <DashCard
            id="h-cohorts"
            title="Cohorts"
            action={
              <SectionLink role={role} section="cohorts" href={adminRoutes.cohorts}>
                Manage cohorts
              </SectionLink>
            }
          >
            {data.cohorts.length === 0 ? (
              <p className="text-body-md text-text-caption">No cohorts yet.</p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {data.cohorts.map((c) => (
                  <li key={c.id} className="py-2.5 first:pt-0 last:pb-0 text-body-md text-on-surface">
                    {[c.name, c.isDefault ? "Default" : null, c.disabled ? "Disabled" : null, `${c.applications} ${c.applications === 1 ? "application" : "applications"}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </li>
                ))}
              </ul>
            )}
          </DashCard>

          {/* Card 5: Active mentors — "Anil Mehta · 2 of 5 startups". */}
          <DashCard
            id="h-mentors"
            title="Active mentors"
            action={
              <SectionLink role={role} section="users" href={adminRoutes.mentors()}>
                View mentors
              </SectionLink>
            }
          >
            {data.mentors.length === 0 ? (
              <p className="text-body-md text-text-caption">No active mentors yet.</p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {data.mentors.map((m) => (
                  <li key={m.id} className="py-2.5 first:pt-0 last:pb-0 text-body-md text-on-surface">
                    {m.fullName} · {m.assigned} of {m.capacity} startups
                  </li>
                ))}
              </ul>
            )}
          </DashCard>
        </div>
      </div>
    </div>
  );
}

/** A dashboard card: heading (tied to the section for screen readers) + optional link on the right. */
function DashCard({ id, title, action, children }: { id: string; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card padding="none" className="p-5" aria-labelledby={id} role="region">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 id={id} className="text-title text-text-heading">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

/** One list row: text left, value or link right. */
function Row({ children }: { children: ReactNode }) {
  return <li className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">{children}</li>;
}

/** Teal text link, shown only when the role may open that section. */
function SectionLink({ role, section, href, children }: { role: AdminRole; section: Section; href: string; children: ReactNode }) {
  if (!canView(role, section)) return null;
  return (
    <Link href={href} className="text-label-md text-link hover:underline shrink-0">
      {children}
    </Link>
  );
}

/** One alert: words on the left, "View" button on the right (full width on phones). */
function AlertRow({ alert, role }: { alert: DashboardAlert; role: AdminRole }) {
  const amber = alert.kind === "link_missing";
  const text = amber ? "A session starts within 24 hours with no meeting link." : `${alert.count} notification ${alert.count === 1 ? "email" : "emails"} failed to send.`;
  const detail = amber ? `${alert.startupName} · ${alert.sessionTitle}` : null;
  const target = amber ? { href: adminRoutes.request(alert.requestId), section: "requests" as const } : { href: adminRoutes.reports("audit"), section: "reports" as const };
  const canOpen = canView(role, target.section) && (target.section !== "reports" || role === "super_admin");

  return (
    <li className={`rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${amber ? "bg-amber-bg text-amber-text" : "border border-border-subtle"}`}>
      <div className="min-w-0">
        <p className={`text-body-md ${amber ? "" : "text-on-surface"}`}>{text}</p>
        {detail && <p className="text-label-md mt-0.5">{detail}</p>}
      </div>
      {canOpen && (
        <Link
          href={target.href}
          className="w-full sm:w-auto h-11 sm:h-10 px-4 rounded-lg bg-surface-card text-primary-container border border-primary-container text-label-md flex items-center justify-center hover:bg-primary-soft shrink-0"
        >
          View
        </Link>
      )}
    </li>
  );
}
