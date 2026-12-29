"use client";

/**
 * Investor Connect page body (Screen 23; prototype `investor-connect.html`).
 *
 * Three sections:
 *  1. Intro requests — "N intro request(s) waiting for a decision." + "Open Requests" (→ Requests, Investor → Startup tab).
 *  2. Investors — "Add investor"; table Name · Firm · Email (phones: cards). Email is AmpliNxt-only (PRD §9).
 *  3. Startups that opted in — "Share startup profiles"; table Startup · Domain · Opted in · Shared with (phones: cards).
 * A green banner says what just happened after an add or a share (as in the prototype).
 * Action buttons show only for roles that may edit; the server refuses anyway.
 */
import Link from "next/link";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import type { Investor } from "@/lib/investors";
import { adminRoutes } from "@/lib/routes";
import { AddInvestorModal } from "./AddInvestorModal";
import { ShareProfilesModal } from "./ShareProfilesModal";

/** One opted-in startup, prepared by the server page. */
export interface OptInRow {
  id: string;
  name: string;
  domain: string;
  /** IST calendar days since opting in (0 = today). */
  daysAgo: number;
  /** Firms the profile was already shared with. */
  sharedWith: string[];
}

/** "today", "1 day ago", "5 days ago" */
const ago = (days: number) => (days <= 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`);

/** "No intro requests are waiting." / "1 intro request is waiting…" / "3 intro requests are waiting…" */
function introText(n: number): string {
  if (n === 0) return "No intro requests are waiting.";
  return n === 1 ? "1 intro request is waiting for a decision." : `${n} intro requests are waiting for a decision.`;
}

const TH = "px-6 py-3 text-label-sm text-text-caption";
const CARD = "animate-up bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-1";

export function InvestorConnectView({
  pendingIntros,
  investors,
  optIns,
  canEdit,
  canOpenRequests,
}: {
  pendingIntros: number;
  investors: Investor[];
  optIns: OptInRow[];
  canEdit: boolean;
  canOpenRequests: boolean;
}) {
  const [dialog, setDialog] = useState<"add" | "share" | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // Shares saved but the email to the investor failed.
  const [mailProblem, setMailProblem] = useState<string | null>(null);
  const canShare = investors.length > 0 && optIns.length > 0;

  return (
    <div className="max-w-5xl flex flex-col gap-5 lg:gap-6">
      <div>
        <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Investor Connect</h1>
        <p className="text-body-sm lg:text-body-md text-on-surface-variant mt-1">
          Manage investors and share startup profiles. Intro requests are decided in Requests.
        </p>
      </div>

      {done && (
        <Alert tone="success" className="mb-0">
          {done}
        </Alert>
      )}
      {mailProblem && (
        <Alert tone="warning" className="mb-0">
          {mailProblem}
        </Alert>
      )}

      {/* 1. Intro requests */}
      <section aria-labelledby="h-intro" className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 lg:p-6 flex flex-col gap-3">
        <h2 id="h-intro" className="text-headline-sm text-text-heading">Intro requests</h2>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <p className="text-body-md text-on-surface-variant">{introText(pendingIntros)}</p>
          {canOpenRequests && (
            <Link
              href={adminRoutes.requests("intros")}
              className="h-11 lg:h-10 px-4 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md inline-flex items-center justify-center whitespace-nowrap shrink-0"
            >
              Open Requests
            </Link>
          )}
        </div>
      </section>

      {/* 2. Investors */}
      <section aria-labelledby="h-inv" className="lg:bg-surface-card lg:rounded-xl lg:border lg:border-border-subtle lg:shadow-sm lg:overflow-hidden">
        <div className="lg:p-6 lg:border-b lg:border-border-subtle flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <h2 id="h-inv" className="text-headline-sm text-text-heading">Investors</h2>
          {canEdit && (
            <Button onClick={() => setDialog("add")} className="whitespace-nowrap shrink-0">
              Add investor
            </Button>
          )}
        </div>
        {investors.length === 0 ? (
          <p className="mt-3 lg:mt-0 lg:px-6 lg:py-8 text-body-md text-on-surface-variant">No investors yet.</p>
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface">
                    <th scope="col" className={TH}>Name</th>
                    <th scope="col" className={TH}>Firm</th>
                    <th scope="col" className={TH}>Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {investors.map((i) => (
                    <tr key={i.id} className="animate-up">
                      <td className="px-6 py-4 text-label-md text-text-heading whitespace-nowrap">{i.fullName}</td>
                      <td className="px-6 py-4 text-body-sm text-on-surface-variant whitespace-nowrap">{i.firm}</td>
                      <td className="px-6 py-4 text-body-sm text-on-surface-variant whitespace-nowrap">{i.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="lg:hidden mt-3 flex flex-col gap-3">
              {investors.map((i) => (
                <article key={i.id} className={CARD}>
                  <h3 className="text-title text-text-heading">{i.fullName}</h3>
                  <p className="text-body-sm text-on-surface-variant">{i.firm}</p>
                  <p className="text-body-sm text-on-surface-variant break-all">{i.email}</p>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {/* 3. Startups that opted in */}
      <section aria-labelledby="h-opt" className="lg:bg-surface-card lg:rounded-xl lg:border lg:border-border-subtle lg:shadow-sm lg:overflow-hidden">
        <div className="lg:p-6 lg:border-b lg:border-border-subtle flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <h2 id="h-opt" className="text-headline-sm text-text-heading">Startups that opted in</h2>
          {canEdit && (
            // Disabled until there is at least one investor and one opted-in startup to share.
            <Button variant="secondary" disabled={!canShare} onClick={() => setDialog("share")} className="whitespace-nowrap shrink-0 border-primary-container! text-primary-container!">
              Share startup profiles
            </Button>
          )}
        </div>
        {optIns.length === 0 ? (
          <p className="mt-3 lg:mt-0 lg:px-6 lg:py-8 text-body-md text-on-surface-variant">No startups have opted in yet.</p>
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface">
                    <th scope="col" className={TH}>Startup</th>
                    <th scope="col" className={TH}>Domain</th>
                    <th scope="col" className={TH}>Opted in</th>
                    <th scope="col" className={TH}>Shared with</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {optIns.map((s) => (
                    <tr key={s.id} className="animate-up">
                      <td className="px-6 py-4 text-label-md text-text-heading whitespace-nowrap">{s.name}</td>
                      <td className="px-6 py-4 text-body-sm text-on-surface-variant whitespace-nowrap">{s.domain}</td>
                      <td className="px-6 py-4 text-body-sm text-on-surface-variant whitespace-nowrap tabular-nums">{ago(s.daysAgo)}</td>
                      <td className="px-6 py-4 text-body-sm text-on-surface-variant">{sharedText(s.sharedWith)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="lg:hidden mt-3 flex flex-col gap-3">
              {optIns.map((s) => (
                <article key={s.id} className={CARD}>
                  <h3 className="text-title text-text-heading">{s.name}</h3>
                  <p className="text-body-sm text-on-surface-variant tabular-nums">
                    {s.domain} · {ago(s.daysAgo)}
                  </p>
                  <p className="text-body-sm text-on-surface-variant">Shared with: {sharedText(s.sharedWith)}</p>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {canEdit && (
        <>
          <AddInvestorModal
            open={dialog === "add"}
            onClose={() => setDialog(null)}
            knownEmails={investors.map((i) => i.email)}
            onAdded={(name) => {
              setDialog(null);
              setDone(`${name} was added to the investors.`);
              setMailProblem(null);
            }}
          />
          <ShareProfilesModal
            open={dialog === "share"}
            onClose={() => setDialog(null)}
            investors={investors}
            startups={optIns.map((s) => ({ id: s.id, name: s.name }))}
            onShared={(count, investorName, emailed) => {
              setDialog(null);
              setDone(`${count} ${count === 1 ? "startup profile was" : "startup profiles were"} shared with ${investorName}.`);
              setMailProblem(emailed ? null : `The email to ${investorName} could not be sent. Share again to send it once more.`);
            }}
          />
        </>
      )}
    </div>
  );
}

/** "Harbor Light Ventures, Northbridge Seed Fund" or "Not shared yet". */
function sharedText(firms: string[]): string {
  return firms.length > 0 ? firms.join(", ") : "Not shared yet";
}
