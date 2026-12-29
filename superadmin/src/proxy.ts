/**
 * Proxy (Next.js 16 name for middleware): runs on the server before every page.
 *
 * 1. Content-Security-Policy with a fresh nonce per request (System Design §10).
 *    Only our own scripts (and Next.js's, which carry the nonce) may run, so an
 *    injected <script> is blocked even if some text slipped through.
 * 2. Refreshes the Supabase session: a short-lived token is renewed here, because Server
 *    Components cannot write cookies.
 * 3. Quick sign-in gate: panel pages need the session cookie; without it the
 *    person goes to /login. This is only a fast first filter — the real check
 *    (JWT signature, expiry, role) runs in `requireSection()` on every page, and
 *    the database re-checks the role with RLS.
 */
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SESSION_COOKIE, hasSessionCookie } from "@/lib/auth/session-cookie";
import { secureCookies, supabaseSettings } from "@/lib/supabase/env";

/** Pages that work without a session (sign-in flow and system pages). */
const PUBLIC_PATHS = [
  "/login",
  "/forgot-password",
  "/reset-password",
  "/accept-invite",
  "/session-expired",
  "/no-access",
  "/offline",
];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Builds the CSP header. Dev mode needs 'unsafe-eval' for React's debug tools. */
function contentSecurityPolicy(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'`,
    // React sets a few inline style attributes (icon size, progress width).
    "style-src-attr 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob:",
    `connect-src 'self' ${supabase}`.trim(),
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    // Not on an http:// test server: the browser would ask for files over HTTPS and find nothing.
    ...(isDev || !secureCookies() ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Renew the token when needed. New cookies go to the page (request) and to the browser (response).
  const fresh: { name: string; value: string; options: object }[] = [];
  if (hasSessionCookie(request.cookies.getAll())) {
    const { url, key } = supabaseSettings();
    const supabase = createServerClient(url, key, {
      cookieOptions: { name: SESSION_COOKIE, httpOnly: true, secure: secureCookies(), sameSite: "strict", path: "/" },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list) {
          list.forEach((cookie) => {
            request.cookies.set(cookie.name, cookie.value);
            fresh.push(cookie);
          });
        },
      },
    });
    await supabase.auth.getClaims(); // this call triggers the refresh
  }
  const withFreshCookies = (response: NextResponse) => {
    fresh.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
    return response;
  };

  // Signed-out visitor on a panel page: send to login, remembering where they were going.
  if (!isPublic(pathname) && !hasSessionCookie(request.cookies.getAll().filter((cookie) => cookie.value))) {
    const login = new URL("/login", request.url);
    if (pathname !== "/" && pathname !== "/dashboard") login.searchParams.set("next", pathname + search);
    return withFreshCookies(NextResponse.redirect(login));
  }

  // Fresh, unguessable nonce for this request only.
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = contentSecurityPolicy(nonce);

  // Next.js reads the nonce from the request's CSP header and adds it to its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return withFreshCookies(response);
}

export const config = {
  // Skip build files, icons and prefetches (they need no CSP or gate).
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|icon.svg).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
