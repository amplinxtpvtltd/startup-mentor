/**
 * Emails about mentors and account changes. Server-only (called from the data functions and server actions).
 *
 * Decisions are already saved when these are sent, so they go out after the answer (`after`): a slow or
 * failed mailbox never undoes a decision. `sendMail` logs every try, and the Dashboard warns about failures.
 */
import { after } from "next/server";
import { formatDateTime } from "@/lib/datetime";
import { sendMail } from "@/lib/server/mailer";
import { requiredSetting } from "@/lib/supabase/env";
import type { SignInMethod } from "./model";

/** Pages of the Startup / Mentor app used in emails. */
const portal = (path: string) => `${requiredSetting("PORTAL_SITE_URL")}${path}`;
export const invitationLink = (token: string) => portal(`/accept-invite?token=${token}`);
export const setPasswordLink = (token: string) => portal(`/set-password?token=${token}`);
const loginLink = () => portal("/login?role=mentor");

interface Person {
  name: string;
  email: string;
}

/** The invitation (one-time link, 7 days). False when it could not be sent. */
export function mailInvitation(to: Person, token: string): Promise<boolean> {
  return sendMail({
    template: "mentor_invitation",
    to: to.email,
    subject: "You are invited to mentor with AmpliNxt",
    lines: [
      `Hello ${to.name},`,
      "AmpliNxt invites you to join the AECO Collective as a mentor for construction technology startups.",
      "Open the link to create your account with this email address. It works once, for 7 days.",
    ],
    button: { label: "Accept invitation", href: invitationLink(token) },
  });
}

/** Sign-in details of a mentor the team added. False when the email could not be sent. */
export function mailCredential(to: Person, method: SignInMethod, secret: string, expiresAt: number): Promise<boolean> {
  const until = formatDateTime(expiresAt);
  const link = method === "link";
  return sendMail({
    template: "mentor_sign_in_details",
    to: to.email,
    subject: "Your AECO Collective mentor account",
    lines: [
      `Hello ${to.name},`,
      "AmpliNxt created your mentor account. Your username is this email address.",
      ...(link
        ? [`Set your password to start. The link works once, until ${until}.`]
        : [`Your temporary password: ${secret}`, `It works until ${until}. You choose your own password when you log in for the first time.`]),
    ],
    button: link ? { label: "Set your password", href: secret } : { label: "Log in", href: loginLink() },
  });
}

/** Result of an onboarding review. */
export function mailOnboardingDecision(to: Person, decision: "approve" | "changes" | "reject", text = ""): void {
  const content = {
    approve: {
      subject: "Welcome: you are now an AmpliNxt mentor",
      lines: ["Your onboarding is approved. Startups can see your profile now.", "Log in to open your dashboard."],
      button: { label: "Go to your dashboard", href: loginLink() },
    },
    changes: {
      subject: "AmpliNxt asked for a few changes",
      lines: ["We reviewed your mentor onboarding and need a few changes.", `Note from AmpliNxt: ${text}`, "Log in to see each item and fix it."],
      button: { label: "See what to change", href: loginLink() },
    },
    reject: {
      subject: "Your mentor application",
      lines: ["Thank you for applying to mentor with AmpliNxt. Your application was not approved.", `Reason: ${text}`],
      button: undefined,
    },
  }[decision];
  after(() => sendMail({ template: `mentor_onboarding_${decision}`, to: to.email, subject: content.subject, lines: [`Hello ${to.name},`, ...content.lines], button: content.button }));
}

/** Result of a renew / extend / close request. `message` is the same text as the bell notification. */
export function mailAssociationDecision(to: Person, kind: string, approved: boolean, message: string): void {
  after(() =>
    sendMail({
      template: "mentor_association",
      to: to.email,
      subject: approved ? "Your AmpliNxt association was updated" : "Your association request was not approved",
      lines: [`Hello ${to.name},`, `Your request to ${kind} your association with AmpliNxt was ${approved ? "approved" : "not approved"}.`, message],
      button: { label: "Log in", href: loginLink() },
    }),
  );
}

/** Tells people their account was approved, blocked or opened again (one email after the other). */
export function mailAccountChanges(people: readonly Person[], change: "approve" | "block" | "unblock"): void {
  const text = {
    approve: { subject: "Your AECO Collective account is approved", line: "AmpliNxt approved your account." },
    block: { subject: "Your AECO Collective account is blocked", line: "AmpliNxt blocked your account, so you cannot log in. Reply to your AmpliNxt contact if you think this is a mistake." },
    unblock: { subject: "Your AECO Collective account is open again", line: "AmpliNxt opened your account again. You can log in as before." },
  }[change];
  after(async () => {
    for (const person of people) {
      await sendMail({ template: `account_${change}`, to: person.email, subject: text.subject, lines: [`Hello ${person.name},`, text.line] });
    }
  });
}
