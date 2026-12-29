"use server";

/**
 * Auth API: the ONE place where the auth screens talk to the backend. Server actions, so passwords
 * and codes go straight to our server and never touch browser storage.
 *
 * Rules (Startup PRD S-01 to S-06, Mentor PRD M-01 to M-06, System Design §4):
 *  - Login: 5 wrong tries lock the account for 15 minutes; one IP address may fail 20 times.
 *    Counted in the database. A wrong email and a wrong password get the same answer.
 *  - Signup: the account gets its role only after the emailed code is right (`finish_signup`).
 *  - Codes: 6 digits, 10 minutes, one use, 5 tries, resend after 30 seconds.
 *  - Every input is checked again here; the browser's check is only feedback.
 *  - Never log passwords, codes or tokens.
 */
import { after } from "next/server";
import { cookies } from "next/headers";
import { hashToken, keyedHash, newCode, newToken } from "@/lib/server/tokens";
import { requiredSetting } from "@/lib/supabase/env";
import { must } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isStrongPassword, isValidEmail, isValidName, isValidPhone } from "@/lib/validation";
import {
  INVITE_COOKIE, clearFlow, codeHash, currentFlow, findInvitation, flowToken, getGoogleProfile, googleReady, ipKey, limitByIp,
  openSession, sendFlowCode, setInviteCookie, startFlow, type FlowKind, type Service, type SignupData,
} from "./flow";
import { isRole, type Role } from "./role";
import { afterSignupPath, loginPath, setPasswordPath } from "./routes";
import type { EmailSignupInput, GoogleResult, GoogleSignupInput, LoginResult, OtpKind, OtpResult, SignupResult } from "./types";

const MAX_TRIES = 5;
const MAX_TRIES_PER_IP = 20;
const LOCK_MINUTES = 15;

/** Trims and lower-cases an email, or stops when it is not one (the browser can send anything). */
function cleanEmail(value: unknown): string {
  if (typeof value !== "string" || !isValidEmail(value)) throw new Error("bad email");
  return value.trim().toLowerCase();
}
/** Optional short text: trimmed, cut, or left out. */
const shortText = (value: unknown, max = 120): string | undefined => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined);
/** "+91" + "98765 43210" → "+919876543210", or stops. */
function cleanPhone(countryCode: unknown, phone: unknown): string {
  if (typeof countryCode !== "string" || !/^\+\d{1,3}$/.test(countryCode) || typeof phone !== "string" || !isValidPhone(countryCode, phone)) throw new Error("bad phone");
  return countryCode + phone.replace(/\D/g, "");
}

/** Email + password login. `role` is the switch value the person chose. */
export async function login(input: { role: Role; email: string; password: string }): Promise<LoginResult> {
  const email = cleanEmail(input?.email);
  const password = typeof input?.password === "string" ? input.password.slice(0, 128) : "";
  const db = createServiceClient();
  const keys = [keyedHash("portal-account", email), await ipKey("portal-ip")] as const;

  // 1. Locked? Say so without checking the password.
  for (const key of keys) {
    if ((must("login_lock_seconds", await db.rpc("login_lock_seconds", { p_key: key })) as number) > 0) return { status: "locked" };
  }

  // 2. Check the password with Supabase Auth. On success the session is saved in cookies.
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // A server problem is not the person's fault: do not count it. The screen shows its safe message.
    if ((error.status ?? 500) >= 500) throw new Error(`auth: ${error.message}`);
    if (error.status === 429) return { status: "locked" }; // Supabase's own rate limit
    return countWrongTry(db, keys);
  }

  // 3. Only now, with the password proven, read the account's real role: never from the switch.
  const profile = must("profiles", await db.from("profiles").select("role, status, must_change_password, temp_password_expires_at").eq("id", data.user.id).maybeSingle());

  // No profile, a suspended account, or an AmpliNxt team account (they use the Superadmin panel): same answer as a wrong password.
  if (!profile || profile.status !== "active" || !isRole(profile.role)) {
    await supabase.auth.signOut({ scope: "local" });
    return countWrongTry(db, keys);
  }
  must("login_succeeded", await db.rpc("login_succeeded", { p_key: keys[0] }));

  // 4. Right password, other portal: sign out and point the person to the right login form.
  if (profile.role !== input.role) {
    await supabase.auth.signOut({ scope: "local" });
    return { status: "wrong_role", actualRole: profile.role };
  }

  // 5. A temporary password from AmpliNxt only opens "Set your password", and only for 48 hours.
  if (profile.must_change_password) {
    await supabase.auth.signOut({ scope: "local" });
    if (profile.temp_password_expires_at && Date.parse(profile.temp_password_expires_at) <= Date.now()) return { status: "temp_password_expired" };
    const token = newToken();
    must("password_reset_links", await db.from("password_reset_links").insert({
      user_id: data.user.id, token_hash: hashToken(token), expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    }));
    return { status: "set_password", next: setPasswordPath(token) };
  }
  return { status: "ok" };
}

/** Counts a wrong try for the account and the IP address. The try that reaches the limit answers "locked". */
async function countWrongTry(db: Service, [account, ip]: readonly [string, string]): Promise<LoginResult> {
  const count = async (key: string, max: number) =>
    (must("login_failed", await db.rpc("login_failed", { p_key: key, p_max: max, p_minutes: LOCK_MINUTES })) as { retry_after_seconds: number }[])[0]?.retry_after_seconds ?? 0;
  const waits = await Promise.all([count(account, MAX_TRIES), count(ip, MAX_TRIES_PER_IP)]);
  return Math.max(...waits) > 0 ? { status: "locked" } : { status: "invalid_credentials" };
}

/** Creates the login account (without any role yet) and emails the code. */
export async function registerWithEmail(input: EmailSignupInput): Promise<SignupResult> {
  const email = cleanEmail(input?.email);
  if (!isRole(input.role) || !isValidName(input.fullName) || !isStrongPassword(input.password)) throw new Error("signup: input refused");
  const data: SignupData = {
    role: input.role,
    full_name: input.fullName.trim(),
    phone: cleanPhone(input.countryCode, input.phone),
    method: "email",
    email_type: input.emailType === "company" ? "company" : input.emailType === "personal" ? "personal" : undefined,
    organisation: shortText(input.organisation),
    referral: shortText(input.referral),
  };
  const db = createServiceClient();
  await limitByIp(db, "signup");
  return startSignup(db, email, input.password, data);
}

/** Shared by email signup and "Accept invitation": login account + password, then the emailed code. */
async function startSignup(db: Service, email: string, password: string, data: SignupData): Promise<SignupResult> {
  if (must("profiles", await db.from("profiles").select("id").eq("email", email).maybeSingle())) return { status: "email_taken" };

  // An earlier signup that was never finished left an account without a profile: use it again with the new password.
  let userId = must("auth_user_id_by_email", await db.rpc("auth_user_id_by_email", { p_email: email })) as string | null;
  if (userId) {
    const updated = await db.auth.admin.updateUserById(userId, { password });
    if (updated.error) throw new Error(`updateUserById: ${updated.error.message}`);
  } else {
    const created = await db.auth.admin.createUser({ email, password, email_confirm: false });
    if (created.error) throw new Error(`createUser: ${created.error.message}`);
    userId = created.data.user.id;
  }
  const code = await startFlow(db, "signup", { email, userId, data });
  if (!(await sendFlowCode("signup", email, code))) throw new Error("the signup code could not be emailed");
  return { status: "ok" };
}

/** Checks a 6-digit code. The page never knows the right code; the database decides. */
export async function verifyOtp(input: { kind: OtpKind; code: string }): Promise<OtpResult> {
  const kind: FlowKind = input?.kind === "reset" ? "reset" : "signup";
  const token = await flowToken(kind);
  if (!token) return { status: "expired" };
  const code = typeof input.code === "string" && /^\d{6}$/.test(input.code) ? input.code : "";

  const db = createServiceClient();
  const rows = must("check_auth_flow_code", await db.rpc("check_auth_flow_code", { p_token_hash: hashToken(token), p_kind: kind, p_code_hash: codeHash(token, code) })) as {
    status: "ok" | "incorrect" | "expired" | "locked"; attempts_left: number;
  }[];
  const answer = rows[0];
  if (!answer) throw new Error("check_auth_flow_code: no answer");
  if (answer.status === "incorrect") return { status: "incorrect", attemptsLeft: answer.attempts_left };
  if (answer.status !== "ok") return { status: answer.status };
  if (kind === "reset") return { status: "ok", next: "" }; // the same page goes on to "New password"

  const flow = await currentFlow(db, "signup");
  if (!flow?.user_id) return { status: "expired" };
  return { status: "ok", next: await finishSignup(db, flow.id, flow.user_id, flow.email) };
}

/** The email is proven: create the profile, sign the person in, and return their first page. */
async function finishSignup(db: Service, flowId: string, userId: string, email: string): Promise<string> {
  const role = must("finish_signup", await db.rpc("finish_signup", { p_flow_id: flowId })) as Role;
  const confirmed = await db.auth.admin.updateUserById(userId, { email_confirm: true });
  if (confirmed.error) throw new Error(`updateUserById: ${confirmed.error.message}`);
  await openSession(db, email);
  await clearFlow("signup");
  return afterSignupPath(role);
}

/** Sends a fresh code (the old one stops working). The database refuses when it is too soon. */
export async function resendOtp(kind: OtpKind): Promise<void> {
  const flowKind: FlowKind = kind === "reset" ? "reset" : "signup";
  const token = await flowToken(flowKind);
  if (!token) throw new Error("no open signup or reset");
  const code = newCode();
  const rows = must("renew_auth_flow_code", await createServiceClient().rpc("renew_auth_flow_code", {
    p_token_hash: hashToken(token), p_kind: flowKind, p_code_hash: codeHash(token, code),
  })) as { email: string; known: boolean }[];
  const row = rows[0];
  if (!row) throw new Error("a new code is not allowed yet");
  if (row.known && !(await sendFlowCode(flowKind, row.email, code))) throw new Error("the code could not be emailed");
}

/**
 * Forgot password, step 1. The answer is always the same, whether or not the email has an account,
 * so nobody can use this form to find out who is registered. An unknown email gets an attempt that can never succeed.
 */
export async function requestPasswordReset(rawEmail: string): Promise<void> {
  const email = cleanEmail(rawEmail);
  const db = createServiceClient();
  await limitByIp(db, "password-reset");
  const profile = must("profiles", await db.from("profiles").select("id, role, status").eq("email", email).maybeSingle());
  const known = Boolean(profile && profile.status === "active" && isRole(profile.role));
  const code = await startFlow(db, "reset", { email, userId: known && profile ? profile.id : null });
  // Sent after the answer: a slower answer would tell a stranger that the email has an account.
  if (known) after(() => sendFlowCode("reset", email, code));
}

/** Forgot password, last step: saves the new password after the code was accepted. */
export async function resetPassword(newPassword: string): Promise<void> {
  if (typeof newPassword !== "string" || !isStrongPassword(newPassword)) throw new Error("password refused");
  const db = createServiceClient();
  const flow = await currentFlow(db, "reset");
  if (!flow?.user_id || !flow.verified_at) throw new Error("the code was not checked");
  must("auth_flows", await db.from("auth_flows").update({ finished_at: new Date().toISOString() }).eq("id", flow.id));
  await savePassword(db, flow.user_id, flow.email, newPassword);
  await clearFlow("reset");
}

/** Saves a password, clears a temporary one and a login lock, and records that it changed (never the value). */
async function savePassword(db: Service, userId: string, email: string, password: string): Promise<void> {
  const saved = await db.auth.admin.updateUserById(userId, { password, email_confirm: true });
  if (saved.error) throw new Error(`updateUserById: ${saved.error.message}`);
  must("profiles", await db.from("profiles").update({ must_change_password: false, temp_password_expires_at: null }).eq("id", userId));
  must("login_succeeded", await db.rpc("login_succeeded", { p_key: keyedHash("portal-account", email.toLowerCase()) }));
  must("credential_events", await db.from("credential_events").insert({ user_id: userId, event: "password_changed" }));
  must("write_audit", await db.rpc("write_audit", { p_action: "account.password_changed", p_entity: "profiles", p_entity_id: userId, p_details: {} }));
}

/** "Set your password" from an emailed link (mentor added by AmpliNxt) or after a temporary password. */
export async function setPasswordWithLink(token: string, password: string): Promise<{ status: "ok"; loginHref: string } | { status: "expired" }> {
  if (typeof password !== "string" || !isStrongPassword(password)) throw new Error("password refused");
  if (typeof token !== "string" || token.length > 100) return { status: "expired" };
  const db = createServiceClient();
  // Use the link up in the same step as the check, so it works once even with two clicks at the same moment.
  const link = must("password_reset_links", await db.from("password_reset_links")
    .update({ used_at: new Date().toISOString() }).eq("token_hash", hashToken(token)).is("used_at", null).gt("expires_at", new Date().toISOString())
    .select("id, user_id, profiles(email, role, status)").maybeSingle());
  const person = link?.profiles as unknown as { email: string; role: string; status: string } | undefined;
  // Links of the AmpliNxt team belong to the Superadmin panel, not here.
  if (!link || !person || person.status !== "active" || !isRole(person.role)) return { status: "expired" };
  try {
    await savePassword(db, link.user_id, person.email, password);
  } catch (error) {
    must("password_reset_links", await db.from("password_reset_links").update({ used_at: null }).eq("id", link.id)); // let the person try again
    throw error;
  }
  return { status: "ok", loginHref: loginPath(person.role) };
}

/** "Continue with Google": returns Google's address. After Google the browser comes back to /auth/callback. */
export async function continueWithGoogle(input: { role: Role; intent: "login" | "signup" }): Promise<GoogleResult> {
  if (!isRole(input?.role) || !(await googleReady())) throw new Error("Google login is not available");
  (await cookies()).delete(INVITE_COOKIE);
  return googleAddress(input.role);
}

async function googleAddress(role: Role): Promise<GoogleResult> {
  const { data, error } = await (await createClient()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${requiredSetting("PORTAL_SITE_URL")}/auth/callback?role=${role}`, skipBrowserRedirect: true },
  });
  if (error || !data.url) throw new Error(`signInWithOAuth: ${error?.message ?? "no address"}`);
  return { next: data.url };
}

/** Google signup, last step: phone and consent. Google has already proven the email address. */
export async function completeGoogleSignup(input: GoogleSignupInput): Promise<GoogleResult> {
  const google = await getGoogleProfile();
  if (!google || !isRole(input?.role) || !isValidName(input.fullName)) throw new Error("google signup: input refused");
  const email = google.email.toLowerCase();
  const db = createServiceClient();
  const userId = must("auth_user_id_by_email", await db.rpc("auth_user_id_by_email", { p_email: email })) as string | null;
  if (!userId) throw new Error("google signup: no account");

  // Coming from an invitation: it must be for this same email.
  const inviteToken = (await cookies()).get(INVITE_COOKIE)?.value;
  const invitation = inviteToken ? await findInvitation(db, inviteToken) : null;
  const invited = invitation?.status === "valid" && invitation.email.toLowerCase() === email && input.role === "mentor";

  await startFlow(db, "signup", {
    email, userId,
    data: {
      role: input.role, full_name: input.fullName.trim(), phone: cleanPhone(input.countryCode, input.phone), method: "google",
      email_type: input.emailType === "company" ? "company" : input.emailType === "personal" ? "personal" : undefined,
      organisation: shortText(input.organisation), invitation_id: invited ? invitation.id : undefined,
    },
  });
  // Nobody may keep a password that was set on this email before its owner came through Google.
  const cleared = await db.auth.admin.updateUserById(userId, { password: `${newToken()}Aa1!` });
  if (cleared.error) throw new Error(`updateUserById: ${cleared.error.message}`);
  const flow = await currentFlow(db, "signup");
  if (!flow) throw new Error("google signup: flow missing");
  must("auth_flows", await db.from("auth_flows").update({ verified_at: new Date().toISOString() }).eq("id", flow.id));
  const next = await finishSignup(db, flow.id, userId, email);
  (await cookies()).delete(INVITE_COOKIE);
  return { next };
}

/** Mentor invitation: sets the password and emails the code. The email comes from the invitation, never from the page. */
export async function acceptInvitation(input: { token: string | undefined; password: string }): Promise<{ status: "ok" | "expired" | "email_taken" }> {
  if (typeof input?.password !== "string" || !isStrongPassword(input.password)) throw new Error("password refused");
  const db = createServiceClient();
  const invitation = await findInvitation(db, input.token);
  if (invitation.status !== "valid") return { status: "expired" };
  const email = invitation.email.toLowerCase();
  // The name and phone number are asked in onboarding step 1; until then the part before "@" is shown.
  return startSignup(db, email, input.password, { role: "mentor", full_name: email.split("@")[0]?.slice(0, 80) || "Mentor", phone: null, method: "invite", invitation_id: invitation.id });
}

/** Mentor invitation with Google. The callback compares Google's email with the invited one. */
export async function acceptInvitationWithGoogle(input: { token: string | undefined }): Promise<GoogleResult> {
  const invitation = await findInvitation(createServiceClient(), input?.token);
  if (invitation.status !== "valid" || !input.token || !(await googleReady())) throw new Error("invitation or Google login not available");
  await setInviteCookie(input.token);
  return googleAddress("mentor");
}

/** "Request a new invitation" on an expired link. The database allows one request per link. */
export async function requestNewInvitation(token: string | undefined): Promise<void> {
  const db = createServiceClient();
  await limitByIp(db, "invitation-request");
  const known = must("request_new_invitation", await db.rpc("request_new_invitation", { p_token_hash: hashToken(typeof token === "string" ? token.slice(0, 100) : "") }));
  if (!known) throw new Error("unknown invitation link");
}

/** Leaves the registration wizard: signs out on this browser. The answers are saved on the server. */
export async function leaveWizard(): Promise<{ next: string }> {
  await (await createClient()).auth.signOut({ scope: "local" });
  return { next: loginPath("startup") };
}
