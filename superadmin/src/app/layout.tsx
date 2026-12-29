import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

/**
 * Root layout of the Superadmin panel.
 *
 * - Plus Jakarta Sans is downloaded at build time and served from our own server,
 *   so browsers never call Google Fonts for text (privacy, DPDP Act 2023).
 * - Every page is rendered per request: the proxy (`src/proxy.ts`) puts a fresh
 *   CSP nonce on each request, and admin data must never be cached at build time.
 */
const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-plus-jakarta",
});

export const metadata: Metadata = {
  title: { default: "AECO Collective Super Admin", template: "%s — AECO Collective Super Admin" },
  description: "AECO Collective Superadmin panel, AmpliNxt ConTech Foundry team only.",
  // The admin panel must never appear in search results.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // full phone screen; shell bars add safe-area padding themselves
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Reading the request headers makes every page dynamic, so Next.js can apply the CSP nonce.
  await headers();
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="bg-surface font-sans text-body-md text-on-surface antialiased min-h-screen">{children}</body>
    </html>
  );
}
