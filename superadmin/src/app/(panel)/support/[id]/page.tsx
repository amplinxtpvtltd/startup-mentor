/**
 * Support message + reply (SA-05 detail; prototype `support-detail.html`, Screen 25a).
 * Opened from the inbox ("Reply" / "View").
 *
 * Page: "← Back to support" · "Support message" + status badge (Open amber / Replied green)
 *  · Message card: "From: <name> · <role>", "Page: …", "Sent: …", the message (plain text)
 *  · Reply card: Open = "Your reply" box + "The reply is sent by email to <email>." + "Send reply"
 *                Replied = the sent reply, read-only, with when it was sent (no Send button).
 * Website = one column; mobile = back arrow in the top bar (shell), "Send reply" fixed at the bottom.
 *
 * Server Component: role check first (Super Admin only), unknown id → not-found page.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ReplyForm } from "@/components/support/ReplyForm";
import { SENDER_ROLE_LABEL, plainText } from "@/components/support/supportRules";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime, formatDateTime, timeAgo } from "@/lib/datetime";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";
import { getSupportMessage } from "@/lib/support";

export const metadata: Metadata = { title: "Support message" };

export default async function SupportMessagePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSection("support"); // role check first
  const { id } = await params;
  // An id with an odd shape can never exist: show "not found" without asking the database.
  if (!isRecordId(id)) notFound();
  const message = await getSupportMessage(id);
  if (!message) notFound();

  const now = currentTime();
  const open = message.status === "open";
  const mayReply = canEdit(session.role, "support");

  return (
    <div className="max-w-3xl">
      {/* Website back link (on mobile the top bar shows a back arrow). */}
      <Link href={adminRoutes.support} className="hidden lg:inline-flex items-center gap-1 text-label-md text-link hover:underline mb-4">
        <Icon name="arrow_back" size={18} />
        Back to support
      </Link>

      <div className="flex flex-col gap-4 lg:gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Support message</h1>
          <StatusBadge kind="support" status={message.status} />
        </div>

        {/* Message card: sender, page, time, then the message as plain text. */}
        <Section id="h-msg" title="Message">
          <div className="flex flex-col gap-1">
            <p className="text-body-md text-on-surface break-words">
              From: {plainText(message.fromName)} · {SENDER_ROLE_LABEL[message.role]}
            </p>
            <p className="text-body-sm lg:text-body-md text-on-surface-variant">Page: {plainText(message.page)}</p>
            <p className="text-body-sm lg:text-body-md text-on-surface-variant">
              Sent:{" "}
              <time dateTime={new Date(message.sentAt).toISOString()} title={formatDateTime(message.sentAt)}>
                {timeAgo(message.sentAt, now)}
              </time>
            </p>
          </div>
          <p className="text-body-md text-on-surface pt-3 border-t border-border-subtle whitespace-pre-wrap break-words">
            {plainText(message.message)}
          </p>
        </Section>

        {/* Reply card: the form while Open, the sent reply (read-only) once Replied. */}
        <Section id="h-reply" title="Reply">
          {open && mayReply ? (
            <ReplyForm id={message.id} email={message.email} />
          ) : message.reply ? (
            <div className="flex flex-col gap-2">
              <p className="text-label-md text-on-surface-variant">
                Reply sent {timeAgo(message.reply.sentAt, now)} by email to {message.email}
              </p>
              <p className="text-body-md text-on-surface whitespace-pre-wrap break-words rounded-lg bg-surface-container-low p-3">
                {plainText(message.reply.text)}
              </p>
            </div>
          ) : (
            <p className="text-body-md text-text-caption">No reply has been sent yet.</p>
          )}
        </Section>
      </div>
    </div>
  );
}

/** A white card with a heading tied to it for screen readers. */
function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 lg:p-6 flex flex-col gap-3">
      <h2 id={id} className="text-headline-sm text-text-heading">
        {title}
      </h2>
      {children}
    </section>
  );
}
