import type { NextConfig } from "next";

/**
 * Next.js settings for the Superadmin panel (AmpliNxt team only).
 *
 * - `output: "standalone"` builds a small, self-contained server folder. The Docker
 *   image runs only that folder, which keeps RAM low on our single 8 GB server
 *   (System Design §2.1).
 * - `poweredByHeader: false` stops the server announcing that it runs Next.js.
 * - The static headers below are the basic browser protections (System Design §10).
 *   The Content-Security-Policy needs a fresh nonce on every request, so it is set
 *   in `src/proxy.ts`, not here.
 */
const securityHeaders = [
  // Browsers must use HTTPS for the next 2 years (the reverse proxy also redirects HTTP).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Stop browsers guessing file types (blocks some upload / XSS tricks).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Nobody may show the admin panel inside another site's frame (clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  // Send only the site name, never the full admin URL, to other sites.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Switch off browser features the panel never uses.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Admin pages hold personal data: never keep them in shared caches.
  { key: "Cache-Control", value: "no-store" },
];

/** This app's own folder. Next.js must not guess a parent folder that has another lockfile. */
const appRoot = import.meta.dirname;

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: appRoot,
  turbopack: { root: appRoot },
  poweredByHeader: false,
  reactStrictMode: true,
  // Uploads go through server actions (default limit 1 MB): SOP PDFs up to 10 MB, Add mentor
  // sends two 10 MB PDFs + a 2 MB photo. Go-live: move big files to signed direct-to-storage uploads.
  // The reverse proxy must allow the same size.
  experimental: { serverActions: { bodySizeLimit: "24mb" } },
  async headers() {
    // Static build files are fingerprinted, so they may be cached; everything else is no-store (above).
    return [{ source: "/((?!_next/static).*)", headers: securityHeaders }];
  },
};

export default nextConfig;
