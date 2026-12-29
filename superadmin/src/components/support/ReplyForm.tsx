"use client";

/**
 * "Your reply" form on the Support message page (prototype `support-detail.html`, Screen 25a).
 *
 * Rules (checked here for feedback, and again on the server): a reply cannot be empty, and
 * has at most 1000 characters. "Send reply" calls the server action; the server emails the
 * sender, marks the message Replied and logs it. The page then re-renders from the server
 * and shows the sent reply (read-only). Nothing is saved in the browser.
 *
 * "Send reply" is fixed at the bottom on phones (detail page: no footer tabs), inline on the website.
 */
import { useState, useTransition, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { sendSupportReplyAction } from "@/app/(panel)/support/actions";
import { REPLY_MAX, checkReply } from "./supportRules";

export function ReplyForm({ id, email }: { id: string; email: string }) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [reply, setReply] = useState("");
  // The "empty" error shows after the first Send attempt, then updates as the person types.
  const [tried, setTried] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const fieldError = (tried ? checkReply(reply) : null) ?? serverError ?? undefined;

  /** "Send reply": check, then send to the server. */
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    setMessage(null);
    if (checkReply(reply)) return;
    startTransition(async () => {
      const result = await sendSupportReplyAction(id, reply);
      if (result.ok) {
        showToast(`Reply sent by email to ${email}.`);
      } else if (result.fieldErrors?.reply) {
        setServerError(result.fieldErrors.reply);
      } else {
        // Also as a toast: when someone else replied first, the page re-renders without this form.
        setMessage(result.message);
        showToast(result.message, "error");
      }
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-1.5">
      {message && (
        <Alert tone="error" className="mb-2">
          {message}
        </Alert>
      )}
      <Textarea
        label="Your reply"
        rows={4}
        value={reply}
        maxLength={REPLY_MAX}
        showCount
        error={fieldError}
        hint={`The reply is sent by email to ${email}.`}
        onChange={(e) => {
          setReply(e.target.value);
          setServerError(null);
        }}
      />
      {/* While an error shows, the shared Textarea hides the hint, so the email note stays visible here. */}
      {fieldError && <p className="text-body-sm text-on-surface-variant">The reply is sent by email to {email}.</p>}

      {/* Spacer so the fixed mobile bar never covers the form. */}
      <div className="lg:hidden h-20" aria-hidden="true" />
      <div className="fixed lg:static bottom-0 inset-x-0 z-30 bg-surface-card lg:bg-transparent border-t lg:border-0 border-border-subtle p-4 lg:p-0 lg:pt-3 shadow-[0_-4px_12px_rgba(26,28,32,0.08)] lg:shadow-none">
        <Button type="submit" loading={pending} className="w-full lg:w-auto h-12 lg:h-11 px-6">
          Send reply
        </Button>
      </div>
    </form>
  );
}
