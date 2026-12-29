"use server";

/**
 * "Change password" of a signed-in mentor (Mentor PRD M-26, Login & security).
 *
 * The current password is asked again, so an open laptop is not enough to take over the account. Wrong tries count
 * towards the same lock as the login page (5 tries, 15 minutes). Passwords are never logged.
 */
import { keyedHash } from "@/lib/server/tokens";
import { must } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isStrongPassword } from "@/lib/validation";

const MAX_TRIES = 5;
const LOCK_MINUTES = 15;
const LOCKED = "Too many wrong tries. Wait 15 minutes, then try again.";

/** Returns an error text for the form, or null when the password was changed. */
export async function changePassword(current: string, next: string): Promise<string | null> {
  if (typeof current !== "string" || typeof next !== "string" || current.length > 128 || !isStrongPassword(next)) return "The new password does not meet the rules.";
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email) throw new Error("changePassword: not signed in");
  const profile = must("profiles", await supabase.from("profiles").select("role, status").eq("id", data.user.id).maybeSingle());
  if (profile?.role !== "mentor" || profile.status !== "active") throw new Error("changePassword: not allowed");

  // 1. Locked after too many wrong tries?
  const db = createServiceClient();
  const key = keyedHash("portal-account", data.user.email.toLowerCase());
  if ((must("login_lock_seconds", await db.rpc("login_lock_seconds", { p_key: key })) as number) > 0) return LOCKED;

  // 2. The current password. This opens a fresh session in this browser; a wrong password leaves the old one as it is.
  const check = await supabase.auth.signInWithPassword({ email: data.user.email, password: current });
  if (check.error) {
    if ((check.error.status ?? 500) >= 500) throw new Error(`auth: ${check.error.message}`);
    if (check.error.status === 429) return LOCKED;
    must("login_failed", await db.rpc("login_failed", { p_key: key, p_max: MAX_TRIES, p_minutes: LOCK_MINUTES }));
    return "That is not your current password.";
  }
  must("login_succeeded", await db.rpc("login_succeeded", { p_key: key }));

  // 3. Save it as the signed-in person, so this browser stays signed in.
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) {
    if (error.code === "same_password") return "Choose a password different from your current one.";
    throw new Error(`updateUser: ${error.message}`);
  }
  must("credential_events", await db.from("credential_events").insert({ user_id: data.user.id, event: "password_changed" }));
  must("write_audit", await db.rpc("write_audit", { p_action: "account.password_changed", p_entity: "profiles", p_entity_id: data.user.id, p_details: {} }));
  return null;
}
