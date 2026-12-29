/**
 * "Remember this device for 30 days" (Superadmin PRD §2.2). SERVER-ONLY.
 *
 * The browser keeps a random token in an httpOnly cookie; the database keeps only its hash
 * (table `admin_trusted_devices`). It replaces the emailed code, never the password.
 */
import { cookies } from "next/headers";
import { hashToken, newToken } from "@/lib/server/tokens";
import { secureCookies } from "@/lib/supabase/env";
import { must } from "@/lib/supabase/result";
import type { createServiceClient } from "@/lib/supabase/service";
import { authRoutes } from "@/lib/routes";

type Service = ReturnType<typeof createServiceClient>;

const DEVICE_COOKIE = "aeco_admin_device";
const DEVICE_DAYS = 30;

/** Called right after a correct code, when the person left the tick box on. */
export async function rememberDevice(db: Service, userId: string): Promise<void> {
  const token = newToken();
  const maxAge = DEVICE_DAYS * 24 * 60 * 60;
  must("admin_trusted_devices", await db.from("admin_trusted_devices").insert({
    user_id: userId, token_hash: hashToken(token), expires_at: new Date(Date.now() + maxAge * 1000).toISOString(),
  }));
  // httpOnly: scripts cannot read it. Strict: never sent from another site. /login: only the login pages get it.
  (await cookies()).set(DEVICE_COOKIE, token, { httpOnly: true, secure: secureCookies(), sameSite: "strict", path: authRoutes.login, maxAge });
}

/** True when this browser was remembered for this person and the 30 days are not over. */
export async function isRememberedDevice(db: Service, userId: string): Promise<boolean> {
  const token = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (!token || token.length > 100) return false;
  const now = new Date().toISOString();
  // One statement: finds the device and notes when it was last used.
  const found = must("admin_trusted_devices", await db.from("admin_trusted_devices")
    .update({ last_used_at: now }).eq("user_id", userId).eq("token_hash", hashToken(token)).gt("expires_at", now).select("id"));
  return found.length > 0;
}

/** After a password change every remembered device of the person needs a code again. */
export async function forgetDevices(db: Service, userId: string): Promise<void> {
  must("admin_trusted_devices", await db.from("admin_trusted_devices").delete().eq("user_id", userId));
}
