/**
 * Supabase client that acts as the SIGNED-IN TEAM MEMBER (Server Components, server actions).
 * Every query runs with that person's rights, so the database (RLS + admin_* functions)
 * checks the role again. Use this one for all data; make a new client for each request.
 */
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SESSION_COOKIE } from "@/lib/auth/session-cookie";
import { secureCookies, supabaseSettings } from "./env";

/** Same cookie rules here and in the proxy: page scripts cannot read it, other sites cannot send it. */
export function sessionCookieOptions() {
  return { name: SESSION_COOKIE, httpOnly: true, secure: secureCookies(), sameSite: "strict" as const, path: "/" };
}

export async function createClient() {
  const { url, key } = supabaseSettings();
  const jar = await cookies();
  return createServerClient(url, key, {
    cookieOptions: sessionCookieOptions(),
    cookies: {
      getAll: () => jar.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // A Server Component cannot write cookies. Safe to ignore: the proxy already refreshed them.
        }
      },
    },
  });
}
