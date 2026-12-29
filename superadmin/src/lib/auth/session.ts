/**
 * The signed-in team member, read on the SERVER for every panel page.
 * Server-only module: never import it from a "use client" file.
 *
 * Flow (System Design §4, decided 24 Dec 2026: admin login = email + password + OTP):
 *  1. Password is checked, then a 6-digit code is sent; only after the code is right
 *     does the server set the httpOnly, Secure, SameSite=Strict session cookie.
 *  2. `src/proxy.ts` sends anyone without that cookie to /login (fast, cheap check).
 *  3. Every panel layout / page calls `requireSection(...)`: it verifies the session
 *     with Supabase Auth (signature, expiry, role claim) and the role's access.
 *  4. The database re-checks the same role with RLS on every query.
 *
 * `readSession()` asks the database function `admin_me()`. The API checks the token's signature and
 * expiry; the function checks that the person is an active team member, that THIS session passed the
 * login code, and that it was used in the last 30 minutes. No row = not signed in.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { authRoutes } from "@/lib/routes";
import { asAdminRole, canView, type AdminRole, type Section } from "./rbac";
import { hasSessionCookie } from "./session-cookie";

/** The signed-in team member, as every panel page needs it. */
export interface AdminSession {
  userId: string;
  fullName: string;
  email: string;
  role: AdminRole;
}

/**
 * Verifies the session with the backend. Null = not signed in.
 * `cache` keeps the answer for one request: the layout and the page ask, the database is asked once.
 */
const readSession = cache(async (): Promise<AdminSession | null> => {
  // No cookie at all: certainly signed out, no need to call the backend.
  if (!hasSessionCookie((await cookies()).getAll())) return null;
  const { data, error } = await (await createClient()).rpc("admin_me").maybeSingle();
  if (error) {
    // PGRST3xx = the token is missing, broken or too old: signed out. Anything else is a real failure.
    if (error.code?.startsWith("PGRST3")) return null;
    throw new Error(`admin_me: ${error.message}`);
  }
  const row = data as { id: string; full_name: string; email: string; role: string } | null;
  const role = asAdminRole(row?.role);
  return row && role ? { userId: row.id, fullName: row.full_name, email: row.email, role } : null;
});

/** The session, or a redirect to the login page when there is none. */
export async function requireSession(): Promise<AdminSession> {
  const session = await readSession();
  if (!session) redirect(authRoutes.login);
  return session;
}

/**
 * The session for a page of one menu section. Sends people without access to
 * the "No access" page (the database would refuse their data anyway).
 */
export async function requireSection(section: Section): Promise<AdminSession> {
  const session = await requireSession();
  if (!canView(session.role, section)) redirect(authRoutes.noAccess);
  return session;
}
