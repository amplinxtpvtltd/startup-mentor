/**
 * Banners of a decided request on the detail page (SA-02; prototype `request-detail.html`):
 *  - ResultBanner: green (accepted / assigned) or grey (rejected / closed) summary of the decision;
 *  - MeetingLinkRow: amber "Link missing" warning (PRD §3) or the saved link, with Add / Change.
 * No hooks; all text rendered as text, and links only through `safeHttpsUrl`.
 */
import { Icon } from "@/components/ui/Icon";
import { formatDayDate, formatTime } from "@/lib/datetime";
import type { RequestDetail } from "@/lib/requests";
import { displayHost, safeHttpsUrl } from "@/lib/safeUrl";
import { OFFER_STATUS, REQUEST_STATUS } from "@/lib/status";

/** Status word for the result banner ("Accepted", "Not this time"). */
function statusLabel(r: RequestDetail): string {
  return r.kind === "offer_to_mentor" ? OFFER_STATUS[r.status].label : REQUEST_STATUS[r.status].label;
}

/**
 * Green (accepted / assigned) or grey (rejected / closed) banner with what was decided.
 * Wording from the prototype's showResult().
 */
export function ResultBanner({
  request,
  party,
  directDone,
  accepted,
}: {
  request: RequestDetail;
  /** "A and B": who was notified of the meeting. */
  party: string;
  /** Result text of a direct accept (offers, cancels), or null. */
  directDone: string | null;
  /** Accepted / assigned (green) or not (grey). */
  accepted: boolean;
}) {
  const decision = request.decision;
  const label = statusLabel(request);
  let text: string;
  let sub: string | null = null;

  if (decision?.meeting) {
    const m = decision.meeting;
    text = "Request accepted.";
    sub =
      `Scheduled for ${formatDayDate(m.startsAt)}, ${formatTime(m.startsAt)} IST (${m.durationMinutes} minutes). ${party} are notified.` +
      (decision.assignedMentor && request.kind === "session" ? ` ${request.mentor.name} is now assigned to ${request.startup.name}.` : "");
  } else if (decision?.reason) {
    text = `Decision sent: ${label}.`;
    sub = `Reason: ${decision.reason}${decision.note ? ` — ${decision.note}` : ""}`;
  } else if (decision && accepted) {
    text = directDone ?? "Request accepted.";
  } else {
    // Closed without a decision by AmpliNxt (for example withdrawn by the sender).
    text = `This request is ${label.toLowerCase()}.`;
    sub = "No action needed.";
  }

  return (
    <div role="status" className={`rounded-lg p-4 mb-5 flex items-start gap-3 ${accepted ? "bg-green-bg text-green-text" : "bg-grey-bg text-grey-text"}`}>
      <Icon name={accepted ? "check_circle" : "info"} filled className="shrink-0 mt-px" />
      <div>
        <p className="text-body-md">{text}</p>
        {sub && <p className="text-body-sm mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

/**
 * Meeting link of an accepted request: amber "Link missing" warning (PRD §3) or the saved
 * link. "Add / Change meeting link" only for roles that may edit, before the meeting starts.
 */
export function MeetingLinkRow({ link, canChange, onChange }: { link: string | null; canChange: boolean; onChange: () => void }) {
  const safe = safeHttpsUrl(link);
  const button = canChange && (
    <button
      type="button"
      onClick={onChange}
      className="h-11 px-4 rounded-lg bg-surface-card border border-primary-container text-primary-container text-label-md hover:bg-primary-soft shrink-0"
    >
      {safe ? "Change link" : "Add meeting link"}
    </button>
  );

  if (!safe) {
    return (
      <div className="rounded-lg bg-amber-bg text-amber-text p-4 mb-5 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <Icon name="warning" filled className="shrink-0 mt-px" />
          <p className="text-body-md">
            <span className="text-label-md">Link missing.</span> Add the meeting link before the session starts, or send it outside the portal.
          </p>
        </div>
        {button}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border-subtle bg-surface-card p-4 mb-5 flex flex-col sm:flex-row sm:items-center gap-3">
      <p className="flex-1 min-w-0 text-body-md text-on-surface break-words">
        Meeting link:{" "}
        <a href={safe} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">
          {displayHost(safe)}
        </a>
      </p>
      {button}
    </div>
  );
}
