/**
 * Server-only helpers behind signup, forgot password, invitations and Google sign-in.
 * Never import this from a "use client" file. The screens call the actions in `api.ts`.
 *
 * The browser keeps a random token in an httpOnly cookie. The table `auth_flows` keeps only the
 * token's hash and a keyed hash of the emailed code, so neither can be read back from the database.
 */
import { cookies, headers } from "next/headers";
import { sendMail } from "@/lib/server/mailer";
import { hashToken, keyedHash, newCode, newToken } from "@/lib/server/tokens";
import { secureCookies, supabaseSettings } from "@/lib/supabase/env";
import { must } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import type { Role } from "./role";
import type { GoogleProfile } from "./types";

export type Service = ReturnType<typeof createServiceClient>;
export type FlowKind = "signup" | "reset";

/** The signup answers kept until the email is proven. Never a password. */
export interface SignupData {
  role: Role;
  full_name: string;
  phone: string | null;
  method: "email" | "google" | "invite";
  email_type?: string;
  organisation?: string;
  referral?: string;
  invitation_id?: string;
}

const COOKIE: Record<FlowKind, string> = { signup: "aeco_signup", reset: "aeco_reset" };
/** The invitation a mentor is answering with Google (kept while the browser is at Google). */
export const INVITE_COOKIE = "aeco_invite";

const cookieOptions = (maxAge: number) => ({ httpOnly: true, secure: secureCookies(), sameSite: "lax" as const, path: "/", maxAge });

/**
 * Phone codes: no SMS / WhatsApp provider is chosen yet (Startup PRD §11 q.7), so the phone step is left out
 * and `profiles.phone_verified_at` stays empty. When a provider exists: send the code here, add the kind
 * "phone" to `auth_flows`, and return true.
 */
export const phoneStepReady = (): boolean => false;

/** Whether Google login is switched on in Supabase. The buttons are hidden when it is not. */
export async function googleReady(): Promise<boolean> {
  const { url, key } = supabaseSettings();
  try {
    const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, next: { revalidate: 300 } });
    const settings = (await response.json()) as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false; // cannot ask: do not offer a button that may fail
  }
}

/** Hash of the caller's IP address, for the "too many tries" counters. */
export async function ipKey(purpose: string): Promise<string> {
  // The reverse proxy adds the real address as the LAST entry; earlier ones can be made up by the caller.
  const forwarded = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return keyedHash(purpose, forwarded || "unknown");
}

/** Counts one use of a public form per IP address and stops when there are too many (30 an hour). */
export async function limitByIp(db: Service, purpose: string): Promise<void> {
  const key = await ipKey(purpose);
  if ((must("login_lock_seconds", await db.rpc("login_lock_seconds", { p_key: key })) as number) > 0) throw new Error(`${purpose}: too many requests from one address`);
  must("login_failed", await db.rpc("login_failed", { p_key: key, p_max: 30, p_minutes: 60 }));
}

const MAIL: Record<FlowKind, { template: string; subject: string; line: string }> = {
  signup: { template: "signup_code", subject: "is your AECO Collective code", line: "Enter it to confirm your email address." },
  reset: { template: "password_reset_code", subject: "is your code to reset your password", line: "Enter it to choose a new password. If you did not ask for this, ignore this email." },
};

export async function sendFlowCode(kind: FlowKind, email: string, code: string): Promise<boolean> {
  const mail = MAIL[kind];
  return sendMail({ template: mail.template, to: email, subject: `${code} ${mail.subject}`, lines: [`Your code is ${code}.`, mail.line, "It works once, for 10 minutes."] });
}

/** Saves a new attempt and its cookie, and returns the code to email. Older attempts for this email stop working. */
export async function startFlow(db: Service, kind: FlowKind, input: { email: string; userId: string | null; data?: SignupData }): Promise<string> {
  const token = newToken();
  const code = newCode();
  must("auth_flows", await db.from("auth_flows").update({ finished_at: new Date().toISOString() }).eq("kind", kind).eq("email", input.email).is("finished_at", null));
  must("auth_flows", await db.from("auth_flows").insert({
    kind, token_hash: hashToken(token), user_id: input.userId, email: input.email, data: input.data ?? {}, code_hash: codeHash(token, code),
  }));
  (await cookies()).set(COOKIE[kind], token, cookieOptions(2 * 60 * 60));
  return code;
}

/** The code's hash includes the token, so the same code in two attempts looks different. */
export const codeHash = (token: string, code: string) => keyedHash("flow-code", token, code);

export async function flowToken(kind: FlowKind): Promise<string | null> {
  const token = (await cookies()).get(COOKIE[kind])?.value;
  return token && token.length <= 100 ? token : null;
}

export async function clearFlow(kind: FlowKind): Promise<void> {
  (await cookies()).delete(COOKIE[kind]);
}

export async function setInviteCookie(token: string): Promise<void> {
  (await cookies()).set(INVITE_COOKIE, token, cookieOptions(15 * 60));
}

/** The attempt behind the cookie, or null (no cookie, unknown, or finished). */
export async function currentFlow(db: Service, kind: FlowKind) {
  const token = await flowToken(kind);
  if (!token) return null;
  return must("auth_flows", await db.from("auth_flows").select("id, user_id, email, data, verified_at").eq("token_hash", hashToken(token)).eq("kind", kind).is("finished_at", null).maybeSingle());
}

/** Signs the person in on this browser, after the server itself has proven who they are. */
export async function openSession(db: Service, email: string): Promise<void> {
  const link = await db.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw new Error(`generateLink: ${link.error.message}`);
  const { error } = await (await createClient()).auth.verifyOtp({ type: "email", token_hash: link.data.properties.hashed_token });
  if (error) throw new Error(`verifyOtp: ${error.message}`);
}

/** The masked email the signup code was sent to ("p***@example.com"), or null when no signup is open. */
export async function getSignupEmail(): Promise<string | null> {
  const flow = await currentFlow(createServiceClient(), "signup");
  return flow ? flow.email.replace(/^(.)[^@]*/, "$1***") : null;
}

/** A mentor invitation behind a link token. */
export async function findInvitation(db: Service, token: string | undefined): Promise<{ status: "valid"; id: string; email: string } | { status: "expired" } | { status: "used" }> {
  if (!token || token.length > 100) return { status: "expired" };
  const row = must("invitations", await db.from("invitations").select("id, email, expires_at, used_at, revoked_at").eq("token_hash", hashToken(token)).eq("kind", "mentor").maybeSingle());
  if (row?.used_at) return { status: "used" };
  if (!row || row.revoked_at || Date.parse(row.expires_at) <= Date.now()) return { status: "expired" };
  return { status: "valid", id: row.id, email: row.email };
}

/** The person who just came back from Google and has no account here yet; null for anyone else. */
export async function getGoogleProfile(): Promise<GoogleProfile | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user?.email || !(user.app_metadata.providers as string[] | undefined)?.includes("google")) return null;
  const profile = must("profiles", await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle());
  if (profile) return null; // already registered
  const domain = (user.user_metadata.custom_claims as { hd?: string } | undefined)?.hd; // only on company (Workspace) accounts
  return { name: String(user.user_metadata.full_name ?? user.user_metadata.name ?? ""), email: user.email, isWorkspace: Boolean(domain), organisation: domain };
}
