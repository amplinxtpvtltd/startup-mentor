import type { NextConfig } from "next";

/**
 * Next.js settings for the Startup + Mentor portal.
 *
 * - `output: "standalone"` builds a small, self-contained server folder.
 *   The Docker image (added later) copies only that folder, which keeps the
 *   image small and the RAM use low on our single 8 GB server (System Design §16).
 * - `poweredByHeader: false` stops the server announcing that it runs Next.js.
 * - The headers below are the basic browser protections (System Design §10).
 *   A strict Content-Security-Policy needs a per-request nonce, so it is added
 *   together with the middleware (JWT + role check) in the next build step.
 */
const securityHeaders = [
  // Browsers must use HTTPS for the next 2 years (the proxy also redirects HTTP).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Stop browsers guessing file types (blocks some upload/XSS tricks).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Nobody may show this portal inside another site's frame (clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  // Send only the site name, never the full URL, to other sites.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Switch off browser features the portal never uses.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/** This app's own folder. Next.js must not guess a parent folder that has another lockfile. */
const appRoot = import.meta.dirname;

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: appRoot,
  turbopack: { root: appRoot },
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
