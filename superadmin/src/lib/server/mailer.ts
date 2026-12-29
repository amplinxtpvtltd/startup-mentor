/**
 * Sends email through the company mailbox (Microsoft Outlook, SMTP). Server-only.
 *
 * Every try is written to `email_log` (template, address, sent / failed), never the text,
 * a code or a link. The Dashboard warns the Super Admin about failed ones.
 * Settings: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM.
 */
import nodemailer from "nodemailer";
import { createServiceClient } from "@/lib/supabase/service";

export interface Mail {
  /** Short name for the log, e.g. "admin_login_code". */
  template: string;
  to: string;
  subject: string;
  /** Plain-text paragraphs. The HTML version is built from them, with every character made safe. */
  lines: string[];
  /** Optional button under the text. */
  button?: { label: string; href: string };
}

/** Makes text safe to put inside HTML. */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Sends one email. Returns false (and logs the reason) when it could not be sent; never throws. */
export async function sendMail(mail: Mail): Promise<boolean> {
  let error: string | null = null;
  try {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
    if (!SMTP_HOST || !SMTP_FROM) throw new Error("Email is not set up on the server (SMTP_HOST, SMTP_FROM).");
    const port = Number(SMTP_PORT ?? 587);
    const transport = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      // A mailbox password is never sent over an unencrypted connection.
      requireTLS: port !== 465 && Boolean(SMTP_USER),
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    const button = mail.button;
    await transport.sendMail({
      from: SMTP_FROM,
      to: mail.to,
      subject: mail.subject,
      text: [...mail.lines, ...(button ? [`${button.label}: ${button.href}`] : []), "AECO Collective, AmpliNxt ConTech Foundry"].join("\n\n"),
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1b1f2a;max-width:560px">${mail.lines
        .map((l) => `<p>${esc(l)}</p>`)
        .join("")}${button ? `<p><a href="${esc(button.href)}" style="display:inline-block;background:#0f4690;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${esc(button.label)}</a></p>` : ""}<p style="color:#667085;font-size:13px">AECO Collective, AmpliNxt ConTech Foundry</p></div>`,
    });
  } catch (e) {
    error = (e instanceof Error ? e.message : "unknown error").slice(0, 300);
    console.error(`[mail] ${mail.template} failed:`, error);
  }
  const { error: logError } = await createServiceClient()
    .from("email_log")
    .insert({ template: mail.template, to_email: mail.to, status: error ? "failed" : "sent", error });
  if (logError) console.error("[mail] email_log failed:", logError.message);
  return error === null;
}
