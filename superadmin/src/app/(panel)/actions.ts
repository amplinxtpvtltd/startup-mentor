"use server";

/**
 * Server actions used by the panel frame (log out, mark notifications read).
 * They run on the server only; the browser just calls them.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signOut } from "@/lib/auth/api";
import { hasSessionCookie } from "@/lib/auth/session-cookie";
import { authRoutes } from "@/lib/routes";
import { markAllNotificationsRead } from "@/lib/shell";

/**
 * Log out: ends the server session, then ALWAYS clears our cookie and opens the
 * login page, even if the backend call failed (a person who asked to leave must
 * never stay signed in on this device).
 */
export async function logoutAction(): Promise<void> {
  try {
    await signOut();
  } catch (error) {
    console.error("[auth] signOut failed:", error instanceof Error ? error.message : error);
  }
  const jar = await cookies();
  jar.getAll().filter((cookie) => hasSessionCookie([cookie])).forEach((cookie) => jar.delete(cookie.name));
  redirect(authRoutes.login);
}

/** "Mark all as read" in the bell. Returns false when the server could not save it. */
export async function markAllReadAction(): Promise<boolean> {
  try {
    await markAllNotificationsRead();
    return true;
  } catch (error) {
    console.error("[bell] mark all read failed:", error instanceof Error ? error.message : error);
    return false;
  }
}
