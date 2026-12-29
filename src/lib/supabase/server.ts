/**
 * Supabase client for server code (Server Components, layouts, Server Actions, Route Handlers).
 *
 * It reads the login session from the request cookies, so each query runs as the signed-in
 * person and RLS limits it to their own rows. Create a NEW client for every request
 * (never share one between requests): it carries that person's session.
 *
 * Server Components may not change cookies. When the session token needs a refresh there,
 * the write below is skipped on purpose: the proxy (`src/proxy.ts`) refreshes the cookies
 * on every request before the page renders, so nothing is lost.
 */
// `next/headers` only works on the server, so a Client Component importing this file fails the build.
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { supabaseSettings } from "./env";

export async function createClient() {
  const { url, key } = supabaseSettings();
  const cookieStore = await cookies(); // Next 16: cookies() is async

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component, where cookies are read-only. Safe to ignore:
          // the proxy has already refreshed the session for this request.
        }
      },
    },
  });
}
