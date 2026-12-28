import type { Metadata } from "next";
import { NotFoundScreen } from "@/components/states/NotFoundScreen";

export const metadata: Metadata = { title: "Page not found" };

/**
 * The 404 page for every address that does not exist (Mentor PRD M-E1).
 *
 * PRODUCTION: when sign-in is connected, read the signed-in person here (without redirecting)
 * and pass the session to `NotFoundScreen`, so a signed-in visitor sees the portal frame.
 * With no session it shows the signed-out version, which is always safe.
 */
export default function NotFound() {
  return <NotFoundScreen />;
}
