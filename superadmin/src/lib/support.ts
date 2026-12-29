/**
 * Support inbox (SA-05, Superadmin PRD §3 "Support messages", §8; prototypes `support.html`,
 * `support-detail.html`) — API seam. Server-only.
 *
 * Mentors (Help & support) and startups (Support) send a message of 10–500 characters to
 * AmpliNxt. It arrives here with the sender, role, page and time; the team replies by email.
 *
 * Data: table `support_messages`, through database functions that allow the Super Admin only.
 *  - The database status 'new' is "Open" here.
 *  - The message is stored as plain text (the database checks 10–500 characters) and never shown as HTML.
 *  - Reply, in three steps: `admin_support_start_reply` claims the message (two admins cannot answer at once),
 *    this server sends the email, `admin_support_finish_reply` stores the reply, marks it Replied, adds a bell
 *    notification for the sender and writes the audit row. When the email fails the message stays Open.
 */
import { sendMail } from "@/lib/server/mailer";
import { must, toMs, toMsOrNull } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";
import type { SupportStatus } from "@/lib/status";

/** Who sent the message. Investors have no portal yet, but the database already accepts their messages. */
export type SupportSenderRole = "mentor" | "startup" | "investor";

/** One row of the inbox. */
export interface SupportMessage {
  id: string;
  /** Person's name; for startups the startup is shown in brackets: "Priya Sharma (BuildTech Robotics)". */
  fromName: string;
  role: SupportSenderRole;
  /** The portal page the message was sent from ("Sessions", "Mentors"...). */
  page: string;
  /** Plain text, 10–500 characters. */
  message: string;
  status: SupportStatus;
  /** When it was sent (ms since 1970, UTC). */
  sentAt: number;
}

/** The detail page adds the email address and, once answered, the reply. */
export interface SupportMessageDetail extends SupportMessage {
  /** Where the reply email goes (visible to AmpliNxt only). */
  email: string;
  reply: { text: string; sentAt: number } | null;
}

/** Inbox filters (from the address `?status=open&role=mentor&page=2`). */
export interface SupportFilters {
  status: SupportStatus | "all";
  role: SupportSenderRole | "all";
  /** 1-based page number. */
  page: number;
}

/** How many messages one inbox page shows. */
export const SUPPORT_PAGE_SIZE = 25;

/** One page of the inbox and the total that matches the filters. */
export interface SupportPage {
  rows: SupportMessage[];
  total: number;
}

/**
 * Result of "Send reply": sent · someone answered it first · someone is sending a reply right now ·
 * the email could not be sent (nothing was saved) · the message no longer exists.
 */
export type ReplyOutcome = "sent" | "already_replied" | "busy" | "email_failed" | "not_found";

/** What both database functions return for one message. */
interface MessageRow {
  id: string; name: string; startup: string | null; role: SupportSenderRole; page: string | null; message: string; open: boolean; created_at: string;
}

/**
 * The portals store the address the person was on ("/startup/boot-camp", "/mentor/sessions/<id>/notes").
 * People read the page's name: "Boot camp", "Sessions".
 */
function pageName(path: string | null): string {
  if (!path) return "Not given";
  if (!path.startsWith("/")) return path;
  const name = path.split(/[/?#]/).filter(Boolean)[1];
  return name ? name.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()) : path;
}

const toMessage = (r: MessageRow): SupportMessage => ({
  id: r.id, fromName: r.startup ? `${r.name} (${r.startup})` : r.name, role: r.role, page: pageName(r.page),
  message: r.message, status: r.open ? "open" : "replied", sentAt: toMs(r.created_at),
});

/** The inbox page for these filters (Open first, then newest first). */
export async function getSupportMessages(filters: SupportFilters): Promise<SupportPage> {
  const data = must("admin_support_messages", await (await createClient()).rpc("admin_support_messages", {
    p_status: filters.status === "all" ? null : filters.status,
    p_role: filters.role === "all" ? null : filters.role,
    p_page: filters.page,
    p_size: SUPPORT_PAGE_SIZE,
  })) as { total: number; rows: MessageRow[] };
  return { total: data.total, rows: data.rows.map(toMessage) };
}

/** One message with the sender's email and the reply, or null when the id does not exist. */
export async function getSupportMessage(id: string): Promise<SupportMessageDetail | null> {
  if (!isUuid(id)) return null;
  const row = must("admin_support_message", await (await createClient()).rpc("admin_support_message", { p_id: id })) as
    | (MessageRow & { email: string; reply: string | null; replied_at: string | null })
    | null;
  if (!row) return null;
  const repliedAt = toMsOrNull(row.replied_at);
  return { ...toMessage(row), email: row.email, reply: row.reply && repliedAt !== null ? { text: row.reply, sentAt: repliedAt } : null };
}

/** Emails the reply to the sender; only when that worked, stores it and marks the message Replied. */
export async function replyToSupportMessage(id: string, text: string): Promise<ReplyOutcome> {
  if (!isUuid(id)) return "not_found";
  const supabase = await createClient();
  const start = must("admin_support_start_reply", await supabase.rpc("admin_support_start_reply", { p_id: id })) as
    | { outcome: "ok"; email: string; name: string; message: string }
    | { outcome: "not_found" | "already_replied" | "busy" };
  if (start.outcome !== "ok") return start.outcome;

  const sent = await sendMail({
    template: "support_reply",
    to: start.email,
    subject: "AmpliNxt answered your support message",
    // One paragraph per line of the reply, then the question it answers.
    lines: [`Hello ${start.name},`, ...text.split(/\s*\n\s*/).filter(Boolean), `Your message was: "${start.message}"`],
  });
  must("admin_support_finish_reply", await supabase.rpc("admin_support_finish_reply", { p_id: id, p_reply: text, p_sent: sent }));
  return sent ? "sent" : "email_failed";
}
