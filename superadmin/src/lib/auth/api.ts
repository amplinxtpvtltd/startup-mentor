/**
 * Auth API seam for the Superadmin panel. SERVER-ONLY: called from server actions
 * in `src/app/(auth)/**`, never from the browser, so passwords and codes go straight
 * to our server over HTTPS and never touch browser storage.
 *
 * Rules (Superadmin PRD §2.2, System Design §4; admin OTP confirmed 24 Dec 2026):
 *  - Login = email + password, then a 6-digit code sent by email (Outlook). A browser the person chose to
 *    remember skips the code for 30 days (lib/auth/devices.ts); the password is always needed.
 *  - 5 failed password OR code attempts → account locked for 5 minutes. Counted on the
 *    server in Redis per account AND per IP; the browser only shows what it is told.
 *  - Messages never reveal whether an email exists ("Email or password is wrong").
 *  - Code: 6 digits, valid 10 minutes, one use; resend allowed after 30 seconds.
 *  - Password reset and invitation links: one-time token, 48 h, only a hash stored.
 *  - Every login, failed attempt, lock, reset and invitation use writes an audit row.
 *  - Never log passwords, codes or tokens.
 *
 * How it works:
 *  - signInWithPassword: lock check, password check with Supabase Auth, role and status check,
 *    then a login challenge (`admin_login_challenges`) and the emailed code. No session yet.
 *  - verifyLoginOtp: the database checks and uses up the code; then the session cookies are set and
 *    the session is written to `admin_sessions`. Without that row the database gives no admin rights
 *    (see migration admin_access), so the code step cannot be skipped by calling the API directly.
 *  - Wrong passwords and codes share one counter per account (5 tries, 5 minutes). The counter per IP
 *    address allows 20, because a whole office can share one address.
 */
import { headers } from "next/headers";
import { after } from "next/server";
import { sendMail } from "@/lib/server/mailer";
import { hashToken, keyedHash, newCode, newToken } from "@/lib/server/tokens";
import { requiredSetting, supabaseSettings } from "@/lib/supabase/env";
import { must } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { authRoutes } from "@/lib/routes";
import { forgetDevices, isRememberedDevice, rememberDevice } from "./devices";
import { ROLE_LABEL, asAdminRole } from "./rbac";

/** Lock rules (Superadmin PRD §2.2). */
const MAX_TRIES = 5;
const MAX_TRIES_PER_IP = 20;
const LOCK_MINUTES = 5;

type Service = ReturnType<typeof createServiceClient>;

/** Lock counter names: hashes, so the table holds no readable email or IP address. */
const accountKey = (email: string) => keyedHash("admin-account", email.toLowerCase());
async function ipKey(): Promise<string> {
  // The reverse proxy adds the real address as the LAST entry; earlier entries can be made up by the caller.
  const forwarded = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return keyedHash("admin-ip", forwarded || "unknown");
}

/** Seconds left on a lock of this account or address (0 = free to try). */
async function lockSeconds(db: Service, keys: string[]): Promise<number> {
  const all = await Promise.all(keys.map(async (k) => must("login_lock_seconds", await db.rpc("login_lock_seconds", { p_key: k })) as number));
  return Math.max(0, ...all);
}

/** Counts a wrong password or code. Writes an audit row, and another one when it causes a lock. */
async function countFailure(db: Service, email: string, step: "password" | "code"): Promise<{ kind: "invalid"; attemptsLeft: number } | { kind: "locked"; retryAfterSeconds: number }> {
  const count = async (key: string, max: number) =>
    (must("login_failed", await db.rpc("login_failed", { p_key: key, p_max: max, p_minutes: LOCK_MINUTES })) as { attempts_left: number; retry_after_seconds: number }[])[0]!;
  const [account, ip] = await Promise.all([count(accountKey(email), MAX_TRIES), count(await ipKey(), MAX_TRIES_PER_IP)]);
  const retryAfterSeconds = Math.max(account.retry_after_seconds, ip.retry_after_seconds);
  await audit(db, retryAfterSeconds > 0 ? "admin.login_locked" : "admin.login_failed", null, { step, account: accountKey(email).slice(0, 12) });
  return retryAfterSeconds > 0 ? { kind: "locked", retryAfterSeconds } : { kind: "invalid", attemptsLeft: account.attempts_left };
}

/** Audit row written by the server (nobody is signed in yet, so the person is named in `entity_id`). */
async function audit(db: Service, action: string, userId: string | null, details: Record<string, string> = {}): Promise<void> {
  must("write_audit", await db.rpc("write_audit", { p_action: action, p_entity: "profiles", p_entity_id: userId, p_details: details }));
}

/** "m***@example.com": enough to recognise the mailbox, not enough to learn it. */
const maskEmail = (email: string) => email.replace(/^(.)[^@]*/, "$1***");

const sendCode = (to: string, code: string) =>
  sendMail({
    template: "admin_login_code",
    to,
    subject: `${code} is your AECO Collective login code`,
    lines: [`Your login code is ${code}.`, "It works once, for 10 minutes. If you did not try to log in, change your password and tell a Super Admin."],
  });

/** Result of the password step. */
export type PasswordStepResult =
  | { kind: "signed_in" } // remembered device: no code needed
  | { kind: "code_sent"; challengeId: string; maskedEmail: string }
  | { kind: "invalid"; attemptsLeft: number }
  | { kind: "locked"; retryAfterSeconds: number };

/** Result of the code step. */
export type CodeStepResult =
  | { kind: "signed_in" }
  | { kind: "invalid"; attemptsLeft: number }
  | { kind: "expired" }
  | { kind: "locked"; retryAfterSeconds: number };

/** Result of opening an emailed link (reset password / invitation). */
export type LinkCheckResult =
  | { kind: "valid"; email: string; fullName?: string; role?: string }
  | { kind: "expired" }
  | { kind: "used" };

/** Step 1: email + password. On success a code is emailed (no session yet), except on a remembered device. */
export async function signInWithPassword(email: string, password: string): Promise<PasswordStepResult> {
  const db = createServiceClient();
  const locked = await lockSeconds(db, [accountKey(email), await ipKey()]);
  if (locked > 0) return { kind: "locked", retryAfterSeconds: locked };

  // Check the password with a client that keeps nothing: no cookie is set at this step.
  const { url, key } = supabaseSettings();
  const checker = createPlainClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await checker.auth.signInWithPassword({ email, password });
  // A server problem is not the person's fault: do not count it as a wrong try.
  if (error && (error.status ?? 500) >= 500) throw new Error(`auth: ${error.message}`);
  if (error || !data.user) return countFailure(db, email, "password");
  await checker.auth.signOut({ scope: "local" }); // the password alone must not leave a session behind

  // Only an active AmpliNxt team member may go on. Same answer as a wrong password.
  const profile = must("profiles", await db.from("profiles").select("id, email, role, status").eq("id", data.user.id).maybeSingle());
  if (!profile || !asAdminRole(profile.role) || profile.status !== "active") return countFailure(db, email, "password");

  if (await isRememberedDevice(db, profile.id)) {
    await startSession(db, profile.id, profile.email, { device: "remembered" });
    return { kind: "signed_in" };
  }

  const challengeId = crypto.randomUUID();
  const code = newCode();
  must("admin_login_challenges", await db.from("admin_login_challenges").insert({ id: challengeId, user_id: profile.id, code_hash: keyedHash(challengeId, code) }));
  if (!(await sendCode(profile.email, code))) throw new Error("the login code could not be emailed");
  return { kind: "code_sent", challengeId, maskedEmail: maskEmail(profile.email) };
}

/** Step 2: the 6-digit code. On success the server sets the session cookie. */
export async function verifyLoginOtp(challengeId: string, code: string, remember: boolean): Promise<CodeStepResult> {
  const db = createServiceClient();
  const challenge = must("admin_login_challenges", await db.from("admin_login_challenges").select("user_id, profiles(email, status)").eq("id", challengeId).maybeSingle());
  const person = challenge?.profiles as unknown as { email: string; status: string } | undefined;
  if (!challenge || !person || person.status !== "active") return { kind: "expired" };
  const locked = await lockSeconds(db, [accountKey(person.email), await ipKey()]);
  if (locked > 0) return { kind: "locked", retryAfterSeconds: locked };

  const answer = must("use_admin_login_code", await db.rpc("use_admin_login_code", { p_challenge_id: challengeId, p_code_hash: keyedHash(challengeId, code) })) as string;
  if (answer === "expired") return { kind: "expired" };
  if (answer !== "ok") return countFailure(db, person.email, "code");

  // Code right: sign in, and remember this browser when the person asked for it.
  await startSession(db, challenge.user_id, person.email);
  if (remember) await rememberDevice(db, challenge.user_id);
  return { kind: "signed_in" };
}

/** Makes a real session for this person and keeps it in our httpOnly cookies. Only after password AND code (or device). */
async function startSession(db: Service, userId: string, email: string, details: Record<string, string> = {}): Promise<void> {
  const link = await db.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw new Error(`generateLink: ${link.error.message}`);
  const supabase = await createClient();
  const signedIn = await supabase.auth.verifyOtp({ type: "email", token_hash: link.data.properties.hashed_token });
  const token = signedIn.data.session?.access_token;
  if (signedIn.error || !token) throw new Error(`verifyOtp: ${signedIn.error?.message ?? "no session"}`);

  // Mark this session as "passed the code". Until this row exists the database gives no admin rights.
  const claims = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { session_id: string };
  must("admin_sessions", await db.from("admin_sessions").insert({ session_id: claims.session_id, user_id: userId }));
  must("login_succeeded", await db.rpc("login_succeeded", { p_key: accountKey(email) }));
  await audit(db, "admin.login", userId, details);
}

/** Sends a new code for the same login challenge (server enforces the 30 s wait). */
export async function resendLoginOtp(challengeId: string): Promise<{ resendAfterSeconds: number }> {
  const db = createServiceClient();
  const challenge = must("admin_login_challenges", await db.from("admin_login_challenges").select("user_id, profiles(email, status)").eq("id", challengeId).maybeSingle());
  const person = challenge?.profiles as unknown as { email: string; status: string } | undefined;
  if (!challenge || !person || person.status !== "active") throw new Error("unknown login challenge");
  const code = newCode();
  // The database refuses when it is too soon or too many codes were sent.
  const renewed = must("renew_admin_login_code", await db.rpc("renew_admin_login_code", { p_challenge_id: challengeId, p_code_hash: keyedHash(challengeId, code) }));
  if (!renewed) throw new Error("a new code is not allowed yet");
  if (!(await sendCode(person.email, code))) throw new Error("the login code could not be emailed");
  return { resendAfterSeconds: 30 };
}

/** Forgot password: always answers the same, whether or not the email exists. */
export async function requestPasswordReset(email: string): Promise<void> {
  const db = createServiceClient();
  // `ilike` compares without letter case; the special characters of a pattern are made plain first.
  const pattern = email.replace(/[\\%_]/g, "\\$&");
  const profile = must("profiles", await db.from("profiles").select("id, email, role, status").ilike("email", pattern).maybeSingle());
  if (!profile || !asAdminRole(profile.role) || profile.status !== "active") return;

  // At most 3 links an hour, so the form cannot be used to flood a mailbox.
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const recent = await db.from("password_reset_links").select("id", { count: "exact", head: true }).eq("user_id", profile.id).gt("created_at", since);
  must("password_reset_links", recent);
  if ((recent.count ?? 0) >= 3) return;

  const token = newToken();
  must("password_reset_links", await db.from("password_reset_links").insert({ user_id: profile.id, token_hash: hashToken(token) }));
  must("credential_events", await db.from("credential_events").insert({ user_id: profile.id, event: "reset_link_sent" }));
  await audit(db, "admin.password_reset_requested", profile.id);
  // Sent after the answer: a slower answer would tell a stranger that this email has an account.
  after(() => sendMail({
    template: "admin_password_reset",
    to: profile.email,
    subject: "Set a new password for the AECO Collective panel",
    lines: ["Someone asked to set a new password for your account.", "The link works once, for 48 hours. If it was not you, ignore this email."],
    button: { label: "Set a new password", href: `${requiredSetting("ADMIN_SITE_URL")}${authRoutes.resetPassword}?token=${token}` },
  }));
}

/** A link's row and person, or why it cannot be used. */
async function findLink(
  db: Service,
  kind: "reset" | "invite",
  token: string,
): Promise<{ kind: "valid"; linkId: string; userId: string; email: string; fullName: string; role: string } | { kind: "expired" } | { kind: "used" }> {
  const hash = hashToken(token);
  // An invitation has no user id, only the email (unique in `profiles`).
  const row = kind === "reset"
    ? must("password_reset_links", await db.from("password_reset_links").select("id, user_id, expires_at, used_at").eq("token_hash", hash).maybeSingle())
    : must("invitations", await db.from("invitations").select("id, email, expires_at, used_at, revoked_at").eq("token_hash", hash).eq("kind", "admin_team").maybeSingle());
  if (!row || ("revoked_at" in row && row.revoked_at)) return { kind: "expired" };
  if (row.used_at) return { kind: "used" };
  if (new Date(row.expires_at).getTime() <= Date.now()) return { kind: "expired" };

  const people = db.from("profiles").select("id, email, full_name, role, status");
  const person = must("profiles", await ("user_id" in row ? people.eq("id", row.user_id) : people.eq("email", row.email)).maybeSingle());
  const role = asAdminRole(person?.role);
  // The account was deactivated or removed after the link was sent.
  if (!person || !role || person.status !== "active") return { kind: "expired" };
  return { kind: "valid", linkId: row.id, userId: person.id, email: person.email, fullName: person.full_name, role: ROLE_LABEL[role] };
}

/** Uses the link up, then saves the password. Used by "Set a new password" and "Accept invitation". */
async function setPasswordWithLink(kind: "reset" | "invite", token: string, newPassword: string): Promise<LinkUseResult> {
  const db = createServiceClient();
  const found = await findLink(db, kind, token);
  if (found.kind !== "valid") return found;

  // Mark it used FIRST, only if nobody else did: of two clicks at the same moment one wins.
  const table = kind === "reset" ? "password_reset_links" : "invitations";
  const taken = must(table, await db.from(table).update({ used_at: new Date().toISOString() }).eq("id", found.linkId).is("used_at", null).select("id"));
  if (taken.length === 0) return { kind: "used" };

  const saved = await db.auth.admin.updateUserById(found.userId, { password: newPassword, email_confirm: true });
  if (saved.error) {
    // Give the link back, so the person can try again.
    must(table, await db.from(table).update({ used_at: null }).eq("id", found.linkId));
    throw new Error(`updateUserById: ${saved.error.message}`);
  }
  // A person who never opened the invitation but set a password with a reset link has joined too.
  if (kind === "reset") must("invitations", await db.from("invitations").update({ used_at: new Date().toISOString() }).eq("kind", "admin_team").eq("email", found.email).is("used_at", null).is("revoked_at", null));
  // Every open panel session of this person ends, and a lock from wrong tries is lifted.
  must("admin_sessions", await db.from("admin_sessions").delete().eq("user_id", found.userId));
  await forgetDevices(db, found.userId);
  must("login_succeeded", await db.rpc("login_succeeded", { p_key: accountKey(found.email) }));
  must("credential_events", await db.from("credential_events").insert({ user_id: found.userId, event: "password_changed" }));
  await audit(db, kind === "reset" ? "admin.password_reset" : "admin.invitation_accepted", found.userId);
  return { kind: "done" };
}

/** Checks a reset-password or invitation token before the form is shown. */
export async function checkLinkToken(kind: "reset" | "invite", token: string): Promise<LinkCheckResult> {
  const found = await findLink(createServiceClient(), kind, token);
  if (found.kind !== "valid") return found;
  return { kind: "valid", email: found.email, fullName: found.fullName, role: found.role };
}

/** Result of using an emailed link: done, or the link ran out / was used meanwhile. */
export type LinkUseResult = { kind: "done" } | { kind: "expired" } | { kind: "used" };

/** Sets a new password from a valid reset link. The token is used up. */
export async function resetPassword(token: string, newPassword: string): Promise<LinkUseResult> {
  return setPasswordWithLink("reset", token, newPassword);
}

/** Team member accepts an invitation and sets a password. The token is used up. */
export async function acceptInvitation(token: string, newPassword: string): Promise<LinkUseResult> {
  return setPasswordWithLink("invite", token, newPassword);
}

/** Ends the server session (Supabase signOut) and clears the session cookie. */
export async function signOut(): Promise<void> {
  const supabase = await createClient();
  // First end the panel session in the database, then the Supabase session (this also clears the cookies).
  const { error } = await supabase.rpc("admin_sign_out");
  await supabase.auth.signOut({ scope: "local" });
  if (error) throw new Error(`admin_sign_out: ${error.message}`);
}
