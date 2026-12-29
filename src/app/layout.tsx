import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import "@/components/motion/motion.css";

/**
 * Plus Jakarta Sans is downloaded once at build time and served from our own
 * server. Browsers therefore never call Google Fonts at run time, which is
 * better for visitor privacy (DPDP Act 2023) and for page speed.
 */
const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-plus-jakarta",
});

export const metadata: Metadata = {
  title: { default: "AECO Collective", template: "%s — AECO Collective" },
  description: "AECO Collective portal for startups and mentors, by AmpliNxt ConTech Foundry.",
  // Login and signup pages must not appear in search results.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // lets the page use the full phone screen (safe-area padding is in globals.css)
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="bg-surface font-sans text-body-md text-on-surface antialiased min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
