/**
 * Proxy (Next 16's new name for "middleware"): runs on the server before a portal page renders.
 *
 * What it does, for every page under /startup and /mentor:
 *  1. Refreshes the Supabase login session. A short-lived access token is renewed here and
 *     the new cookies are written to BOTH the request (so the page sees them now) and the
 *     response (so the browser keeps them). Server Components cannot write cookies, so this
 *     is the one place where the refresh can be saved.
 *  2. Sends anyone who is not signed in to the login page of that portal.
 *
 * What it does NOT do: decide the role or the access state. The portal layouts do that with
 * `getPortalSession`, which reads the role from `profiles` in the database (a token can be
 * up to an hour old; the database is always current). RLS protects the data either way.
 */
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { loginPath } from "@/lib/auth/routes";
import type { Role } from "@/lib/auth/role";
import { supabaseSettings } from "@/lib/supabase/env";

export async function proxy(request: NextRequest) {
  const { url, key } = supabaseSettings();

  // The response we pass on. It is rebuilt when Supabase refreshes cookies (see setAll).
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        // Give the fresh cookies to the page that renders next...
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        // ...and send them back to the browser.
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // "Do not cache" headers from Supabase, so one person's session is never cached for another.
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  // getClaims() checks the token's signature (or asks the Auth server when it cannot),
  // so a hand-made cookie does not count as signed in. Do not put code between
  // createServerClient and this call: it is what triggers the refresh.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  if (!signedIn) {
    // Which portal was asked for decides which login form to show.
    const role: Role = request.nextUrl.pathname.startsWith("/mentor") ? "mentor" : "startup";
    const redirect = NextResponse.redirect(new URL(loginPath(role), request.url));
    // Keep any cookie changes (for example an expired session being cleared).
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}

/** Only the logged-in portals. Login, signup, static files and images never run this. */
export const config = {
  matcher: ["/startup/:path*", "/mentor/:path*"],
};
