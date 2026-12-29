/**
 * Shared server-only plumbing of the Applications seam files (review, rounds, onboarding,
 * profileEdits). Never import it from a "use client" file.
 *
 *  - `callDb`: runs one `admin_*` database function as the signed-in team member. The function
 *    itself checks the role (Super Admin or Reviewer), so a forged call fails there too.
 *  - `isUuid`: ids of these records are UUIDs. Anything else cannot exist, so it is not sent.
 *  - `emailStartup`: the email that goes with a decision, sent after the answer went to the browser.
 *  - `signedFileLink`: a 5-minute link to a file in a private Storage bucket.
 *
 * SQL: `mentor_startup/supabase/migrations/20261229130000_admin_applications.sql`.
 */
import { after } from "next/server";
import { sendMail } from "@/lib/server/mailer";
import { requiredSetting, supabaseSettings } from "@/lib/supabase/env";
import { must } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import type { Outcome } from "./types";

/** Calls one database function and returns its answer. Throws when it fails (the action shows a safe message). */
export async function callDb<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  return must(fn, await (await createClient()).rpc(fn, args)) as T;
}

/** True for a real record id. */
export function isUuid(value: string | undefined): value is string {
  return value !== undefined && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

/** What a decision function answers: "ok" plus who to email, or the word of a refusal. */
export type DecisionAnswer =
  | { result: "ok"; email: string; name: string; startup: string; text?: string; field?: string; moved?: boolean }
  | { result: Exclude<Outcome, "ok"> };

/**
 * Emails the startup's account holder about a decision that is already saved (Startup PRD §7.2).
 * It runs after the answer went to the browser, so a slow mail server never holds the screen.
 * A failure never undoes the decision: it is in `email_log` and the Dashboard warns about it, and
 * the startup has the same message in its bell. `path` is a page of the startup portal.
 */
export function emailStartup(
  to: { email: string; name: string },
  mail: { template: string; subject: string; lines: string[]; label: string; path: string },
): void {
  after(async () => {
    try {
      await sendMail({
        template: mail.template,
        to: to.email,
        subject: mail.subject,
        lines: [`Hello ${to.name},`, ...mail.lines],
        button: { label: mail.label, href: `${requiredSetting("PORTAL_SITE_URL")}${mail.path}` },
      });
    } catch (error) {
      console.error(`[applications] email ${mail.template} not sent:`, error instanceof Error ? error.message : error);
    }
  });
}

/** How long a file link works (seconds). */
const LINK_SECONDS = 300;

/**
 * A short-lived link to one private file, made with the signed-in person's own Storage rights.
 * `file` is the answer of an `admin_open_*_document` function (which wrote the audit row); null = no file.
 * The link must point at our own Supabase server, whatever the answer says.
 */
export async function signedFileLink(bucket: "startup-docs" | "onboarding-docs", file: { path: string; name: string } | null, download: boolean): Promise<string | null> {
  if (!file) return null;
  const { data, error } = await (await createClient()).storage
    .from(bucket)
    .createSignedUrl(file.path, LINK_SECONDS, download ? { download: file.name } : undefined);
  if (error) throw new Error(`createSignedUrl ${bucket}: ${error.message}`);
  if (new URL(data.signedUrl).origin !== new URL(supabaseSettings().url).origin) throw new Error("createSignedUrl: unexpected address");
  return data.signedUrl;
}
