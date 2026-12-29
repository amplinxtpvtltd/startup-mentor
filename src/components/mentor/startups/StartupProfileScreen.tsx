"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { FlyingAvatar } from "@/components/motion/FlyingAvatar";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { PageTitle } from "@/components/portal/page-title";
import { DAY } from "@/lib/datetime";
import { TAGS, type CardTag } from "@/lib/mentor/directory";
import { sendOffer, withdrawOffer } from "@/lib/mentor/offers";
import type { DirectoryStartup, Interest, MentorData } from "@/lib/mentor/types";
import { mentorRoutes } from "@/lib/portal/routes";
import { OfferDialog } from "./OfferDialog";

const ago = (ms: number, now: number) => {
  const days = Math.max(0, Math.floor((now - ms) / DAY));
  return days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
};

/** The small coloured status pill ("Interest sent", "Not this time", "Assigned to you"). */
function Pill({ kind }: { kind: CardTag }) {
  return <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-label-sm ${TAGS[kind].className}`}>{TAGS[kind].label}</span>;
}

/**
 * A startup of the directory (Mentor PRD M-29): the short summary every active mentor can see, what stays
 * locked until AmpliNxt assigns the startup, and the "Offer to mentor" panel (a bar on phones and tablets).
 * The offer goes to AmpliNxt, never to the startup. The button is disabled when the mentor is at the limit.
 */
export function StartupProfileScreen({ data, startup: s, fromInterest }: { data: MentorData; startup: DirectoryStartup; fromInterest: boolean }) {
  const { showToast } = useToast();
  const now = data.now;
  const [dialogOpen, setDialogOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  // How many startups the mentor takes at once (Profile setting), from the server.
  const capacity = data.capacity;
  // The mentor's offer to this startup, from the server (null = none). It changes only after the server confirms
  // a new offer or a withdrawal, so the page never shows an offer that was not saved.
  const [offer, setOffer] = useState<Interest | null>(() => data.interests.find((i) => i.startupId === s.id) ?? null);

  // assigned = AmpliNxt assigned it to this mentor (New / Active). Capacity = New + Active assignments vs the Profile limit.
  const running = data.assignments.filter((a) => a.status === "new" || a.status === "active");
  const assignment = running.find((a) => a.startupId === s.id) ?? null;
  const full = running.length >= capacity;
  const state: "assigned" | "sent" | "declined" | "none" = assignment ? "assigned" : offer ? offer.status : "none";
  const tagKey: CardTag | null = state === "none" ? (s.match ? "match" : null) : state;
  const capText = `You mentor ${running.length} of ${capacity} startups`;

  /** Sends the offer to AmpliNxt. Refused or failed: the pop-up closes and a message says why. */
  async function send(focus: string[], note: string) {
    try {
      const refusal = await sendOffer({ startupId: s.id, focus, note });
      if (refusal) {
        setDialogOpen(false);
        showToast(refusal, "error", "offer");
        return;
      }
    } catch {
      setDialogOpen(false);
      showToast("We could not send your offer. Please try again.", "error", "offer");
      return;
    }
    setOffer({ startupId: s.id, status: "sent", at: Date.now(), focus, note });
    setDialogOpen(false);
    showToast("Offer sent to AmpliNxt.", "success", "offer");
  }

  /** Withdraws the offer. On failure it stays and an error toast asks to try again. */
  async function withdraw() {
    try {
      await withdrawOffer(s.id);
    } catch {
      showToast("We could not withdraw your offer. Please try again.", "error", "offer");
      return;
    }
    setOffer(null);
    showToast("Offer withdrawn.", "success", "offer");
  }

  /** "Offer to mentor": opens the pop-up; disabled at the limit. */
  const offerButton = (size: string): ReactNode => (
    <button
      type="button"
      disabled={full}
      aria-disabled={full || undefined}
      onClick={(event) => {
        opener.current = event.currentTarget;
        setDialogOpen(true);
      }}
      className={`${size} rounded-lg text-label-md ${full ? "bg-surface-container-high text-text-caption cursor-not-allowed" : "bg-primary-container text-on-primary hover:bg-primary-hover"}`}
    >
      Offer to mentor
    </button>
  );

  const similarLink = (size: string): ReactNode => (
    <Link href={`${mentorRoutes.startups}?category=${encodeURIComponent(s.category)}`} className={`${size} rounded-lg border border-primary-container text-primary-container text-label-md hover:bg-surface-container-low inline-flex items-center justify-center`}>
      Find similar startups
    </Link>
  );

  const openLink = (size: string): ReactNode =>
    assignment && (
      <Link href={mentorRoutes.request(assignment.id)} className={`${size} rounded-lg bg-primary-container text-on-primary text-label-md hover:bg-primary-hover inline-flex items-center justify-center`}>
        Open startup
      </Link>
    );

  return (
    <>
      {/* The phone header shows the startup's name. */}
      <PageTitle title={s.name} />
      <div className="px-4 sm:px-6 lg:px-8 pt-5 lg:pt-8 pb-48 md:pb-12">
        <Link href={fromInterest ? `${mentorRoutes.startups}?tab=interest` : mentorRoutes.startups} className="inline-flex items-center gap-1.5 mb-5 text-label-md text-primary-container hover:underline">
          <Icon name="arrow_back" size={18} />
          <span>{fromInterest ? "My interest" : "Find startups"}</span>
        </Link>

        {/* Header card: thin brand line, initials, name, stage, category · city, summary, status tag */}
        <section className="bg-surface-card rounded-xl shadow-sm overflow-hidden mb-5 lg:mb-6">
          <div className="h-1.5 bg-linear-to-r from-gradient-start to-gradient-end" aria-hidden="true" />
          <div className="p-4 md:p-6 lg:p-8 flex items-start gap-4 md:gap-5">
            <FlyingAvatar id={`startup-${s.id}`} hidden className="w-12 h-12 md:w-16 md:h-16 rounded-full bg-primary text-on-primary flex items-center justify-center text-headline-sm md:text-headline-md shrink-0">
              {s.initials}
            </FlyingAvatar>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 md:gap-3">
                <h1 className="text-headline-sm md:text-headline-md text-text-heading break-words">{s.name}</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-primary-container text-label-sm">{s.stage}</span>
              </div>
              <p className="text-body-md text-text-caption mt-0.5">{`${s.category} · ${s.city}`}</p>
              <p className="text-body-md md:text-body-lg text-on-surface font-medium md:font-normal mt-3">{s.summary}</p>
              {tagKey && <span className={`inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-full text-label-sm ${TAGS[tagKey].className}`}>{TAGS[tagKey].label}</span>}
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* Left: what every active mentor can see, then the locked card */}
          <div className="lg:col-span-8 space-y-4 lg:space-y-5">
            {(
              [
                ["Problem", s.problem],
                ["Solution", s.solution],
                ["Customers", s.customers],
              ] as const
            ).filter(([, text]) => text).map(([title, text]) => (
              <section key={title} className="bg-surface-card rounded-xl shadow-sm p-4 md:p-6">
                <h2 className="text-label-md md:text-headline-sm text-text-heading mb-1.5 md:mb-2.5">{title}</h2>
                <p className="text-body-md md:text-body-lg text-on-surface-variant">{text}</p>
              </section>
            ))}
            {s.domains.length > 0 && (
            <section className="bg-surface-card rounded-xl shadow-sm p-4 md:p-6">
              <h2 className="text-label-md md:text-headline-sm text-text-heading mb-2.5 md:mb-3">Innovation domains</h2>
              <div className="flex flex-wrap gap-2">
                {s.domains.map((h) => (
                  <span key={h} className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/60 text-label-md text-on-surface">
                    {h}
                  </span>
                ))}
              </div>
            </section>
            )}
            {/* Locked: shared only after AmpliNxt assigns the startup (PRD M-29) */}
            <section className="bg-surface-container-low rounded-xl border border-outline-variant/60 p-4 md:p-6">
              <div className="flex items-start gap-3 mb-3 md:mb-4">
                <span className="w-9 h-9 rounded-lg bg-surface-container-high text-on-surface-variant flex items-center justify-center shrink-0">
                  <Icon name="lock" size={20} />
                </span>
                <div>
                  <h2 className="text-label-md md:text-headline-sm text-text-heading">Shared after assignment</h2>
                  <p className="text-body-sm md:text-body-md text-on-surface-variant mt-0.5">Pitch deck, traction and founders are shared once AmpliNxt assigns this startup to you.</p>
                </div>
              </div>
              <ul className="space-y-2">
                {["Pitch deck", "Traction", "Founders"].map((label) => (
                  <li key={label} className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-surface-card/70 border border-outline-variant/40 text-on-surface-variant">
                    <Icon name="lock" size={18} />
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Right (wide screens): the offer panel */}
          <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-20 bg-surface-card rounded-xl shadow-sm p-6" aria-label="Mentoring offer">
            {state === "none" && (
              <>
                <h2 className="text-headline-sm text-text-heading mb-2">{`Want to mentor ${s.name}?`}</h2>
                <p className="text-body-md text-on-surface-variant mb-5">Send an offer to AmpliNxt. AmpliNxt reviews it and decides the match. The startup is not contacted directly.</p>
                {offerButton("w-full h-10")}
                {full && <p className="mt-2 text-body-sm text-status-warning">{`You’re at your limit of ${capacity} startups.`}</p>}
                <p className="mt-4 pt-3 border-t border-border-subtle flex items-center gap-2 text-body-sm text-on-surface-variant">
                  <Icon name="pie_chart" size={18} className="text-text-caption" />
                  <span>{capText}</span>
                </p>
              </>
            )}
            {state === "sent" && offer && (
              <>
                <div className="space-y-1.5">
                  <Pill kind="sent" />
                  <p className="text-body-sm text-text-caption">{`Sent ${ago(offer.at, now)} · Waiting for AmpliNxt`}</p>
                </div>
                {offer.focus && offer.focus.length > 0 && (
                  <div className="mt-5">
                    <h3 className="text-label-md text-text-heading mb-2">Your focus</h3>
                    <div className="flex flex-wrap gap-2">
                      {offer.focus.map((x) => (
                        <span key={x} className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/60 text-label-md text-on-surface">
                          {x}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {offer.note && (
                  <div className="mt-5">
                    <h3 className="text-label-md text-text-heading mb-2">Your note</h3>
                    <p className="bg-surface-container-low rounded-lg p-4 text-body-md text-on-surface break-words">{offer.note}</p>
                  </div>
                )}
                <div className="mt-5">
                  <WithdrawButtons full onWithdraw={() => void withdraw()} />
                </div>
              </>
            )}
            {state === "declined" && offer && (
              <>
                <Pill kind="declined" />
                <p className="mt-1.5 text-body-sm text-text-caption">{`Reviewed ${ago(offer.reviewedAt ?? offer.at, now)}`}</p>
                {offer.reason && <p className="mt-4 bg-surface-container-low rounded-lg p-4 text-body-md text-on-surface-variant">{offer.reason}</p>}
                {similarLink("mt-5 w-full h-10")}
              </>
            )}
            {state === "assigned" && (
              <>
                <Pill kind="assigned" />
                <p className="mt-3 text-body-md text-on-surface-variant">AmpliNxt assigned this startup to you. Pitch deck, traction and founders are on its page.</p>
                {openLink("mt-5 w-full h-10")}
              </>
            )}
          </aside>
        </div>
      </div>

      {/* Phones and tablets: offer bar fixed above the footer tabs (tablets have no tabs, so it sits at the bottom) */}
      <div className="lg:hidden fixed inset-x-0 bottom-16 md:bottom-0 z-20 bg-surface-card/95 backdrop-blur border-t border-border-subtle shadow-[0_-4px_16px_-2px_rgba(15,23,42,0.06)]" data-print="hide">
        <div className="max-w-3xl mx-auto px-4 py-3">
          {state === "none" && (
            <>
              <p className={`text-body-sm text-center mb-2 ${full ? "text-status-warning" : "text-on-surface-variant"}`}>{full ? `You’re at your limit of ${capacity} startups.` : capText}</p>
              {offerButton("w-full h-11")}
            </>
          )}
          {state === "sent" && (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <Pill kind="sent" />
                <p className="text-body-sm text-text-caption mt-0.5">Waiting for AmpliNxt</p>
              </div>
              <WithdrawButtons onWithdraw={() => void withdraw()} />
            </div>
          )}
          {state === "declined" && offer && (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <Pill kind="declined" />
                <p className="text-body-sm text-text-caption mt-0.5 truncate">{offer.reason ?? ""}</p>
              </div>
              {similarLink("h-11 px-4 shrink-0")}
            </div>
          )}
          {state === "assigned" && (
            <div className="flex items-center justify-between gap-3">
              <Pill kind="assigned" />
              {openLink("h-11 px-5")}
            </div>
          )}
        </div>
      </div>

      <OfferDialog
        startup={s}
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          requestAnimationFrame(() => {
            if (opener.current?.isConnected) opener.current.focus();
          });
        }}
        onSend={send}
      />
    </>
  );
}

/** Withdraw in two steps: the first click asks ("Confirm withdraw" + "Keep offer"), the second withdraws. */
function WithdrawButtons({ full = false, onWithdraw }: { full?: boolean; onWithdraw: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const width = full ? "w-full " : "";
  return (
    <div className={`flex items-center gap-2 ${full ? "flex-col" : ""}`}>
      <button
        type="button"
        onClick={() => (confirming ? onWithdraw() : setConfirming(true))}
        className={confirming ? `${width}h-10 px-4 rounded-lg bg-status-error text-white text-label-md hover:opacity-90` : `${width}h-10 px-4 rounded-lg border border-status-error text-status-error text-label-md hover:bg-error-container`}
      >
        {confirming ? "Confirm withdraw" : "Withdraw offer"}
      </button>
      {confirming && (
        <button type="button" onClick={() => setConfirming(false)} className={`${width}h-10 px-3 rounded-lg text-label-md text-on-surface-variant hover:bg-surface-container-low`}>
          Keep offer
        </button>
      )}
    </div>
  );
}
