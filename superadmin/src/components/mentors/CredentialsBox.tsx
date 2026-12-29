"use client";

import { useState, useTransition, type ReactNode } from "react";
import { emailCredentialAction } from "@/app/(panel)/mentors/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime } from "@/lib/datetime";
import type { IssuedCredential } from "@/lib/mentors/model";

/**
 * Sign-in details of a mentor, shown ONCE (after Create mentor, Reset password or Resend link).
 *
 * Security rules (System Design §4):
 *  - The secret comes from the server action's answer and lives only in the parent's React
 *    state while this box is on screen. Nothing is written to storage, the address or the console.
 *    Closing the pop-up / leaving the page drops it; it cannot be shown again (only a hash is stored).
 *  - Copy puts only the secret on the clipboard (the username is the mentor's email).
 *  - "Email to mentor" asks the server to send it; the server checks it against the stored hash first.
 *
 * `leaveNote` is the last sentence ("Close this window…" / "Leave this page…"). `done` is the main button.
 */
export function CredentialsBox({ credential, leaveNote, done }: { credential: IssuedCredential; leaveNote: string; done: ReactNode }) {
  const { showToast } = useToast();
  const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");
  const [emailed, setEmailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  const isLink = credential.method === "link";

  /** Copies the secret; if the browser blocks the clipboard, the text stays selectable on screen. */
  async function copySecret() {
    try {
      await navigator.clipboard.writeText(credential.secret);
      setCopy("copied");
    } catch {
      setCopy("manual");
    }
  }

  /** Emails the details to the mentor (server side, audit-logged). */
  function emailToMentor() {
    setError(null);
    startSending(async () => {
      const result = await emailCredentialAction(credential.mentorId, credential.secret);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setEmailed(true);
      showToast(`Sign-in details emailed to ${credential.username}.`);
    });
  }

  const outline = "h-12 sm:h-11";
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border border-border-subtle bg-surface p-4 flex flex-col gap-3">
        <div>
          <p className="text-label-sm text-text-caption">Username</p>
          <p className="text-body-md text-text-heading break-all">{credential.username}</p>
        </div>
        <div>
          <p className="text-label-sm text-text-caption">{isLink ? "Set-password link" : "Temporary password"}</p>
          <p className="text-body-md text-text-heading font-mono break-all select-all">{credential.secret}</p>
        </div>
      </div>
      <p className="text-body-sm text-on-surface-variant">
        {isLink ? "The link works once and expires in 48 hours" : "Shown only once. It expires in 48 hours, and the mentor must change it at first login"}
        {` (${formatDateTime(credential.expiresAt)}). `}
        {leaveNote}
      </p>
      {error && <Alert className="mb-0">{error}</Alert>}
      <div className="flex flex-col sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" className={outline} onClick={copySecret}>
          {copy === "copied" ? "Copied" : copy === "manual" ? "Select and copy" : "Copy"}
        </Button>
        <Button variant="secondary" className={outline} onClick={emailToMentor} loading={sending} disabled={emailed}>
          {emailed ? "Emailed" : "Email to mentor"}
        </Button>
        {done}
      </div>
      {/* Screen readers hear the copy result. */}
      <p className="sr-only" role="status" aria-live="polite">
        {copy === "copied" ? "Copied." : ""}
      </p>
    </div>
  );
}
