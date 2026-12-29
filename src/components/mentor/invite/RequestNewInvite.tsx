"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { signupPath } from "@/lib/auth/routes";
import { requestNewInvitation } from "@/lib/auth/api";

/**
 * The actions of the "invitation expired" page: "Request a new invitation" (it turns grey and says "Request sent"
 * once the server accepts it) and a link to join by signing up instead (PRD §2: two ways to join).
 * The server allows one request per link, so a second click or a reload cannot send it twice.
 */
export function RequestNewInvite({ token }: { token?: string }) {
  // True once the server confirmed the request.
  const [sent, setSent] = useState(false);
  // True while the request is on its way (stops double clicks).
  const [busy, setBusy] = useState(false);

  /** Sends the request. If it fails (network, or backend not connected) the button stays so the mentor can retry. */
  async function handleRequest() {
    setBusy(true);
    try {
      await requestNewInvitation(token);
      setSent(true);
    } catch {
      // Nothing was sent: leave the button enabled for another try.
    }
    setBusy(false);
  }

  return (
    <>
      <button
        type="button"
        disabled={sent || busy}
        onClick={() => void handleRequest()}
        className="w-full h-11 px-6 rounded-lg bg-primary-container text-on-primary text-label-md inline-flex items-center justify-center gap-2 shadow-sm hover:bg-primary-hover disabled:bg-surface-container-high disabled:text-on-surface-variant disabled:shadow-none disabled:cursor-not-allowed"
      >
        <Icon name={sent ? "mark_email_read" : "forward_to_inbox"} size={18} />
        <span>{sent ? "Request sent" : "Request a new invitation"}</span>
      </button>
      {/* Confirmation note (after sending). A live region so screen readers hear it. */}
      <div aria-live="polite" className="w-full">
        {sent && (
          <p className="mt-3 w-full px-3 py-2.5 rounded-lg bg-success-container text-body-sm text-on-surface flex items-center justify-center gap-1.5">
            <Icon name="check_circle" size={18} filled className="text-status-success" />
            <span>Request sent to AmpliNxt. We&apos;ll email you a new invitation link.</span>
          </p>
        )}
      </div>
      <Link href={signupPath("mentor")} className="mt-6 h-10 px-3 rounded-lg text-label-md text-secondary hover:bg-surface-container-low inline-flex items-center gap-1.5">
        <span>Become a mentor instead</span>
        <Icon name="arrow_forward" size={18} />
      </Link>
    </>
  );
}
