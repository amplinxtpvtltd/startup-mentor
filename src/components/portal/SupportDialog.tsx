"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { Textarea } from "@/components/ui/Textarea";
import { SUPPORT_MAX, SUPPORT_MIN, sendSupportMessage } from "@/lib/portal/api";
import { usePortalSession } from "@/lib/portal/session-context";
// PROTOTYPE ONLY – remove before release: sample text so the box is not empty on first open.
import { DEMO_SUPPORT_MESSAGE } from "@/demo/portalDemo";

/**
 * "Support" pop-up: a message box to the AmpliNxt team (same in both portals).
 * Centred pop-up on desktop, bottom sheet on phones.
 *
 * The server checks the length again, cleans the text, logs the request and the
 * team replies by email. Nothing here trusts the browser's checks.
 */
export function SupportDialog({ open, onClose, pagePath }: { open: boolean; onClose: () => void; pagePath: string }) {
  const { session } = usePortalSession();
  return (
    <Modal
      open={open}
      onClose={onClose}
      icon="support_agent"
      title="Support"
      description={
        <>
          Message the AmpliNxt team. We reply to <span className="text-on-surface">{session.user.email}</span>.
        </>
      }
    >
      {/* Mounted only while open, so the box starts fresh every time. */}
      <SupportForm email={session.user.email} pagePath={pagePath} onClose={onClose} />
    </Modal>
  );
}

function SupportForm({ email, pagePath, onClose }: { email: string; pagePath: string; onClose: () => void }) {
  const { showToast } = useToast();
  const [message, setMessage] = useState(DEMO_SUPPORT_MESSAGE); // PROTOTYPE ONLY – remove before release (use "" in production)
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (message.trim().length < SUPPORT_MIN) {
      setError(`Write at least ${SUPPORT_MIN} characters so we can help.`);
      return;
    }
    setSending(true);
    try {
      await sendSupportMessage({ message: message.trim(), page: pagePath });
      onClose();
      showToast(`Message sent. We'll reply to ${email}`);
    } catch {
      setError("We could not send your message. Please try again.");
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Textarea
        label={<span className="sr-only">Your message</span>}
        rows={5}
        maxLength={SUPPORT_MAX}
        showCount
        placeholder="Describe your question or problem"
        value={message}
        error={error}
        autoFocus
        onChange={(event) => {
          setMessage(event.target.value);
          if (event.target.value.trim().length >= SUPPORT_MIN) setError(undefined);
        }}
      />
      <div className="mt-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" icon="send" loading={sending}>
          Send message
        </Button>
      </div>
    </form>
  );
}
