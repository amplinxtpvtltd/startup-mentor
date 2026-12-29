"use client";

/**
 * Request detail (SA-02; prototype `request-detail.html`, Screens 7, 7a–7d, pop-ups 8, 9).
 * One view for every request kind:
 *   session            Startup + profile · Agenda · Primary contact | Mentor + capacity. "Accept and schedule".
 *                      First session with that mentor: accepting also assigns the mentor (capacity checked).
 *   investor_intro     Investor (+ contact) · Note from the investor · Startup | note. "Accept and schedule".
 *   offer_to_mentor    Mentor · Why are you a good fit? · Focus areas · Startup | "The startup never sees this offer."
 *                      "Accept and assign" / "Not this time".
 *   reschedule_cancel  Startup · Session · Primary contact | Mentor. Reschedule → pop-up 8; Cancel → Accept.
 *
 * Layout: website = "← Back to requests", title + status, two columns (8 / 4), action bar under the
 * cards. Mobile = stacked cards, full-width buttons fixed at the bottom (no footer tabs on detail pages).
 * 7a: mentor full → amber banner, Accept disabled (PRD §8). After a decision the server sends the
 * decided request: a result banner replaces the buttons. Buttons are hidden for read-only roles.
 */
import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { Icon } from "@/components/ui/Icon";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { acceptRequestAction } from "@/app/(panel)/requests/actions";
import { GENERIC_ERROR } from "@/lib/backend";
import { formatDayDate, formatTime } from "@/lib/datetime";
import type { MentorSummary, RequestDetail } from "@/lib/requests";
import { adminRoutes } from "@/lib/routes";
import { Chips, ContactCard, DetailCard, InvestorCard, MentorCard, Note, OfferMentorCard, StartupCard, isFull } from "./DetailCards";
import { MeetingLinkModal } from "./MeetingLinkModal";
import { MeetingLinkRow, ResultBanner } from "./DecisionBanners";
import { RejectModal, type RejectCopy } from "./RejectModal";
import { ScheduleModal, type ScheduleCopy } from "./ScheduleModal";
import { CHANGE_LABEL, defaultDuration, needsSchedule, receivedAgo } from "./rules";

/** Everything that changes with the request kind: title, button words, pop-up copy, cards. */
interface KindView {
  title: string;
  acceptLabel: string;
  rejectCopy: RejectCopy;
  /** Set when Accept opens the schedule pop-up; null = Accept saves straight away. */
  schedule: ScheduleCopy | null;
  /** Toast and result text for a direct accept (offers, cancels). */
  directDone: string | null;
  /** Grey line above the buttons (offers). */
  info: string | null;
  /** "A and B" — who is notified of the meeting. */
  party: string;
  left: ReactNode;
  right: ReactNode;
}

/** The mentor that accepting would also assign (first session or offer), or null. */
function mentorToAssign(r: RequestDetail): MentorSummary | null {
  if (r.kind === "offer_to_mentor") return r.mentor;
  if (r.kind === "session" && r.firstSession) return r.mentor;
  return null;
}

function kindView(r: RequestDetail): KindView {
  switch (r.kind) {
    case "session": {
      const party = `${r.startup.name} and ${r.mentor.name}`;
      return {
        title: "Session request",
        acceptLabel: "Accept and schedule",
        rejectCopy: { title: "Reject request", subtitle: `${r.startup.name} → ${r.mentor.name}`, doneToast: "Decision sent" },
        schedule: {
          title: "Accept and schedule",
          subtitle: `${r.startup.name} with ${r.mentor.name}`,
          submitLabel: "Accept and schedule",
          info: `${party} will be notified.`,
          doneToast: "Request accepted",
        },
        directDone: null,
        info: null,
        party,
        left: (
          <>
            <StartupCard startup={r.startup} withProfile />
            <DetailCard title="Agenda">
              <p className="text-body-md text-on-surface">{r.agenda}</p>
              <Chips items={r.focusAreas} />
            </DetailCard>
            <ContactCard contact={r.contact} />
          </>
        ),
        right: (
          <>
            <MentorCard mentor={r.mentor} />
            <Note>
              {r.firstSession
                ? `First session with this mentor: accepting also assigns ${r.mentor.name} to ${r.startup.name}. The startup did not choose a date or time. You set it when you accept.`
                : "The startup did not choose a date or time. You set it when you accept."}
            </Note>
          </>
        ),
      };
    }
    case "investor_intro": {
      const party = `${r.investor.name} and ${r.startup.name}`;
      return {
        title: "Investor → Startup intro",
        acceptLabel: "Accept and schedule",
        rejectCopy: { title: "Reject request", subtitle: `${r.investor.name} → ${r.startup.name}`, doneToast: "Decision sent" },
        schedule: {
          title: "Accept and schedule",
          subtitle: `${r.investor.name} with ${r.startup.name}`,
          submitLabel: "Accept and schedule",
          info: `${party} will be notified.`,
          doneToast: "Request accepted",
        },
        directDone: null,
        info: null,
        party,
        left: (
          <>
            <InvestorCard investor={r.investor} />
            <DetailCard title="Note from the investor">
              <p className="text-body-md text-on-surface">{r.note}</p>
            </DetailCard>
            <StartupCard startup={r.startup} withProfile />
          </>
        ),
        right: <Note boxed>The startup sees this intro only after you accept it. You arrange the meeting.</Note>,
      };
    }
    case "offer_to_mentor":
      return {
        title: "Mentor → Startup offer",
        acceptLabel: "Accept and assign",
        rejectCopy: { title: "Not this time", subtitle: `${r.mentor.name} → ${r.startup.name}`, doneToast: "Decision sent" },
        schedule: null,
        directDone: `Offer accepted. ${r.mentor.name} is assigned to ${r.startup.name}. Both are notified.`,
        info: `Accepting assigns ${r.mentor.name} to ${r.startup.name} and notifies both.`,
        party: `${r.mentor.name} and ${r.startup.name}`,
        left: (
          <>
            <OfferMentorCard mentor={r.mentor} />
            <DetailCard title="Why are you a good fit?">
              <p className="text-body-md text-on-surface">{r.note}</p>
            </DetailCard>
            <DetailCard title="Focus areas">
              <Chips items={r.focusAreas} />
            </DetailCard>
            <StartupCard startup={r.startup} withProfile />
          </>
        ),
        right: <Note boxed>The startup never sees this offer.</Note>,
      };
    case "reschedule_cancel": {
      const isCancel = r.change === "cancel";
      const party = `${r.startup.name} and ${r.mentor.name}`;
      return {
        title: isCancel ? "Cancel request" : "Reschedule request",
        acceptLabel: isCancel ? "Accept" : "Accept and reschedule",
        rejectCopy: { title: "Reject request", subtitle: `${r.startup.name} → ${r.mentor.name}`, doneToast: "Decision sent" },
        schedule: isCancel
          ? null
          : {
              title: "Set a new time",
              subtitle: `${r.startup.name} with ${r.mentor.name}`,
              submitLabel: "Accept and reschedule",
              info: `${party} will be notified.`,
              doneToast: "Session rescheduled",
            },
        directDone: isCancel ? `Session cancelled. ${party} are notified.` : null,
        info: null,
        party,
        left: (
          <>
            <StartupCard startup={r.startup} withProfile={false} />
            <DetailCard title="Session">
              <p className="text-body-md text-on-surface">
                {r.session.title} · {formatDayDate(r.session.startsAt)}, {formatTime(r.session.startsAt)} IST
              </p>
              <p className="text-body-sm text-on-surface-variant">Requested: {CHANGE_LABEL[r.change]}</p>
              {/* Why the sender asks: AmpliNxt needs it to decide. The other side never sees it. */}
              {r.askReason && (
                <p className="text-body-md text-on-surface break-words">
                  Reason: {r.askReason}
                  {r.askNote && ` — ${r.askNote}`}
                </p>
              )}
            </DetailCard>
            <ContactCard contact={r.contact} />
          </>
        ),
        right: (
          <>
            <MentorCard mentor={r.mentor} />
            <Note>If you accept, both sides are notified. If you reject, only the sender is told, with your reason.</Note>
          </>
        ),
      };
    }
  }
}

export function RequestDetailView({ request, canEdit, now }: { request: RequestDetail; canEdit: boolean; now: number }) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  // Which pop-up is open.
  const [dialog, setDialog] = useState<"schedule" | "reject" | "link" | null>(null);
  // Error of a direct accept (offers, cancels), shown above the buttons.
  const [actionError, setActionError] = useState<string | null>(null);

  const view = kindView(request);
  const pending = request.status === "pending";
  const mentor = mentorToAssign(request);
  // 7a: accepting would assign a mentor who has no places left → Accept disabled (Reject stays).
  const blockedByCapacity = pending && mentor !== null && isFull(mentor.capacity);
  const change = request.kind === "reschedule_cancel" ? request.change : null;
  const meeting = request.decision?.meeting ?? null;
  const meetingUpcoming = meeting !== null && meeting.startsAt > now;
  const accepted = request.status === "accepted" || request.status === "assigned";

  /** Accept: opens pop-up 8, or (offers, cancels) saves straight away. */
  function accept() {
    if (blockedByCapacity) return;
    if (needsSchedule(request.kind, change)) {
      setDialog("schedule");
      return;
    }
    setActionError(null);
    startTransition(async () => {
      try {
        const result = await acceptRequestAction({ requestId: request.id, schedule: null });
        if (result.ok) showToast(request.kind === "offer_to_mentor" ? "Offer accepted" : "Session cancelled");
        else setActionError(result.message);
      } catch {
        // Network failure while calling the server: nothing was saved.
        setActionError(GENERIC_ERROR);
      }
    });
  }

  return (
    <div className="max-w-6xl">
      {/* Website only: back link (mobile uses the back arrow in the top bar). */}
      <Link href={adminRoutes.requests()} className="hidden lg:inline-flex items-center gap-1 text-label-md text-link hover:underline mb-4">
        <Icon name="arrow_back" size={18} />
        Back to requests
      </Link>

      {/* Header: request kind, status, when it arrived. */}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-headline-sm lg:text-headline-md text-text-heading">{view.title}</h1>
        {request.kind === "offer_to_mentor" ? <StatusBadge kind="offer" status={request.status} /> : <StatusBadge kind="request" status={request.status} />}
      </div>
      <p className="text-body-md text-on-surface-variant mt-1 mb-5">Received {receivedAgo(request.receivedAt, now).toLowerCase()}</p>

      {/* 7a: the mentor is full (only matters while pending and when accepting assigns the mentor). */}
      {blockedByCapacity && mentor && (
        <Alert tone="warning" className="mb-5">
          {mentor.name} has reached the maximum of {mentor.capacity.max} startups. You can reject this request or ask the startup to choose another mentor.
        </Alert>
      )}

      {/* Result: shown once the request is decided (by anyone). */}
      {!pending && <ResultBanner request={request} party={view.party} directDone={view.directDone} accepted={accepted} />}

      {/* Link missing (PRD §3): accepted with a meeting but no link yet. Warning only, and only before the start. */}
      {accepted && meeting && (meetingUpcoming || meeting.link) && (
        <MeetingLinkRow
          link={meeting.link}
          canChange={canEdit && meetingUpcoming}
          onChange={() => setDialog("link")}
        />
      )}

      {/* Two columns of cards (website); stacked on mobile. */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        <div className="lg:col-span-8 flex flex-col gap-4">{view.left}</div>
        <div className="lg:col-span-4 flex flex-col gap-4">{view.right}</div>
      </div>

      {/* Action bar: only while pending, only for roles that may decide.
          Website: under the cards, right-aligned. Mobile: fixed at the bottom, main action on top. */}
      {pending && canEdit && (
        <>
          <div className="fixed lg:static bottom-0 inset-x-0 z-30 bg-surface-card lg:bg-transparent border-t border-border-subtle p-4 lg:p-0 lg:pt-5 lg:mt-6 shadow-[0_-4px_12px_rgba(26,28,32,0.08)] lg:shadow-none flex flex-col gap-2 lg:items-end">
            {actionError && (
              <Alert tone="error" className="mb-0 w-full lg:w-auto">
                {actionError}
              </Alert>
            )}
            {view.info && <p className="text-body-sm text-on-surface-variant text-center lg:text-right">{view.info}</p>}
            <div className="flex flex-col lg:flex-row-reverse gap-2 lg:gap-3">
              <button
                type="button"
                onClick={accept}
                disabled={blockedByCapacity || isPending}
                aria-busy={isPending}
                className="w-full lg:w-auto h-12 lg:h-11 px-6 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md inline-flex items-center justify-center gap-2 disabled:bg-disabled-bg disabled:text-disabled-text disabled:cursor-not-allowed"
              >
                {isPending && <Icon name="progress_activity" size={18} className="animate-spin" />}
                {view.acceptLabel}
              </button>
              <button
                type="button"
                onClick={() => setDialog("reject")}
                disabled={isPending}
                className="w-full lg:w-auto h-12 lg:h-11 px-6 rounded-lg border border-status-error text-status-error bg-surface-card hover:bg-error-container text-label-md disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {request.kind === "offer_to_mentor" ? "Not this time" : "Reject"}
              </button>
            </div>
          </div>
          {/* Mobile: room under the cards so the fixed bar never covers them. */}
          <div aria-hidden="true" className="h-36 lg:hidden" />
        </>
      )}

      {/* Pop-ups (mounted content only while open). */}
      {view.schedule && (
        <ScheduleModal
          open={dialog === "schedule"}
          onClose={() => setDialog(null)}
          requestId={request.id}
          copy={view.schedule}
          defaultDuration={defaultDuration(request.kind)}
          currentLink={request.kind === "reschedule_cancel" ? request.session.link : null}
          now={now}
        />
      )}
      <RejectModal
        open={dialog === "reject"}
        onClose={() => setDialog(null)}
        requestId={request.id}
        kind={request.kind}
        copy={view.rejectCopy}
        mentorFull={mentor !== null && isFull(mentor.capacity)}
      />
      {meeting && (
        <MeetingLinkModal open={dialog === "link"} onClose={() => setDialog(null)} requestId={request.id} currentLink={meeting.link} forInvestor={request.kind === "investor_intro"} />
      )}
    </div>
  );
}
